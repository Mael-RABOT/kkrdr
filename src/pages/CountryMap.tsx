import { geoNaturalEarth1, geoPath } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import { useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';
import CountryPicker from '../components/CountryPicker';
import PageHead from '../components/PageHead';
import { PageSpinner } from '../components/Spinner';
import { BY_NUMERIC, BY_SHAPE_NAME, countryName, flag, visitedCountries, WORLD_COUNT } from '../countries';
import { usePastCountries } from '../countriesProvider';
import { setPastCountries } from '../data';
import { useDialogs } from '../dialogs';
import { useI18n, useT } from '../i18n';
import { usePoops } from '../poops';
import { useSession } from '../session';
import { findUser, nameKey, useProfilePath } from '../users';

const W = 960;
const H = 470;

/** Every shape, projected once: its country code and SVG path. Antarctica is left out. */
const SHAPES = (() => {
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const all = feature(topo, topo.objects.countries).features as Feature<Geometry, { name: string }>[];
  const shapes = all.filter((f) => f.id !== '010');
  const path = geoPath(geoNaturalEarth1().fitSize([W, H], { type: 'FeatureCollection', features: shapes }));
  return shapes.map((f, i) => ({
    key: String(f.id ?? `n${i}`),
    code: BY_NUMERIC.get(String(f.id)) ?? BY_SHAPE_NAME[f.properties.name],
    d: path(f) ?? '',
  }));
})();

/** Where a user pooped: a world map and the list of countries. No points involved. */
export default function CountryMap() {
  const t = useT();
  const { lang } = useI18n();
  const dialogs = useDialogs();
  const { name = '' } = useParams();
  const { me, users } = useSession();
  const { poops } = usePoops();
  const user = findUser(users, name);
  const id = user?.id ?? '';
  const before = usePastCountries(id);
  const profilePath = useProfilePath();
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const visits = useMemo(() => visitedCountries(poops ?? [], id, before), [poops, id, before]);
  const list = useMemo(
    () =>
      [...visits]
        .map(([code, v]) => ({ code, name: countryName(code, lang), ...v }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, lang)),
    [visits, lang],
  );

  if (!user) return <p className="muted">{t('profile.notFound')}</p>;
  if (name !== user.name && nameKey(name) !== nameKey(user.name)) return <Navigate to={`${profilePath(id)}/map`} replace />;

  const mine = id === me?.id;
  const pickedVisit = picked ? visits.get(picked) : undefined;

  async function saveBefore(codes: string[]) {
    setEditing(false);
    try {
      await setPastCountries(id, codes);
    } catch (err) {
      dialogs.alert(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <>
      <PageHead title={mine ? t('map.titleMine') : t('map.title', { name: user.name })} />
      {!poops ? (
        <PageSpinner label={t('common.loading')} />
      ) : (
        <>
          <section className="card map-card">
            <p className="map-count">
              <strong>{t('map.count', { n: visits.size })}</strong>
              <span className="muted"> · {Math.round((visits.size / WORLD_COUNT) * 100)}% {t('map.ofWorld')}</span>
            </p>
            <svg className="world-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('map.count', { n: visits.size })}>
              {SHAPES.map((s) => {
                const v = s.code ? visits.get(s.code) : undefined;
                const cls = v ? (v.count ? 'visited' : 'before') : '';
                return (
                  <path
                    key={s.key}
                    d={s.d}
                    className={`${cls}${s.code && s.code === picked ? ' picked' : ''}`}
                    onClick={() => s.code && setPicked(s.code === picked ? null : s.code)}
                  />
                );
              })}
            </svg>
            <p className="map-picked muted">
              {picked ? (
                <>
                  {flag(picked)} <strong>{countryName(picked, lang)}</strong> · {pickedVisit ? visitLabel(pickedVisit) : t('map.notYet')}
                </>
              ) : (
                t('map.tapHint')
              )}
            </p>
            <p className="map-legend muted">
              <span className="map-key visited" /> {t('map.legendLogged')}
              <span className="map-key before" /> {t('map.legendBefore')}
            </p>
          </section>

          {mine && (
            <button type="button" className="map-edit" onClick={() => setEditing(true)}>
              {t('map.editBefore')}
            </button>
          )}

          <section className="card">
            {list.length === 0 ? (
              <p className="muted">{mine ? t('map.emptyMine') : t('map.empty')}</p>
            ) : (
              <ul className="map-list">
                {list.map((c) => (
                  <li key={c.code} className={c.code === picked ? 'picked' : ''}>
                    <button type="button" onClick={() => setPicked(c.code === picked ? null : c.code)}>
                      <span className="country-flag" aria-hidden>
                        {flag(c.code)}
                      </span>
                      <span className="map-list-name">{c.name}</span>
                      <span className="muted">{visitLabel(c)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {editing && <CountryPicker title={t('map.editBefore')} selected={before} multiple onDone={saveBefore} onClose={() => setEditing(false)} />}
        </>
      )}
    </>
  );

  function visitLabel(v: { count: number; before: boolean }) {
    const parts = [];
    if (v.count) parts.push(t('map.poops', { n: v.count }));
    if (v.before) parts.push(t('map.before'));
    return parts.join(' · ');
  }
}
