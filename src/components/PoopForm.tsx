import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { countryName, flag, isCountry, recentCountries } from '../countries';
import type { MediaChange, NewPoop } from '../data';
import { useDialogs } from '../dialogs';
import { fmtNum, toLocalInput } from '../format';
import { baseScore } from '../game';
import { useFeed } from '../feed';
import { useI18n, useT, type Key } from '../i18n';
import { usePoops } from '../poops';
import { readPref, writePref } from '../prefs';
import { useSession } from '../session';
import { PLACE_IDS, SIZE_IDS, type Color, type Place, type Poop, type Size } from '../types';
import ColorPicker from './ColorPicker';
import CountryPicker from './CountryPicker';
import PictureField, { initialAttachment, type Attachment } from './PictureField';
import SoundField, { initialSound, type SoundValue } from './SoundField';
import Segmented from './Segmented';
import TypePicker from './TypePicker';

const ratingOptions = [1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }));

interface Props {
  /** Entry being edited; a new one starts from now, smooth, medium, at home. */
  initial?: Poop;
  submitLabel: string;
  /** `media`: the photo and sound to set or remove; left out, they stay as they are. */
  onSave: (p: NewPoop, media: MediaChange) => void;
  /** Extra content under the save button (e.g. delete on the edit page). */
  footer?: ReactNode;
}

/** The log form, shared by the new and edit pages. */
export default function PoopForm({ initial, submitLabel, onSave, footer }: Props) {
  const t = useT();
  const dialogs = useDialogs();
  const sizeOptions = SIZE_IDS.map((v) => ({ value: v, label: t(`size.${v}` as Key) }));
  const placeOptions = PLACE_IDS.map((v) => ({ value: v, label: t(`place.${v}` as Key) }));
  const [at, setAt] = useState(() => toLocalInput(initial?.at ?? new Date()));
  const [type, setType] = useState<number | undefined>(initial?.type ?? 4);
  const [size, setSize] = useState<Size | undefined>(initial?.size ?? 'M');
  const [place, setPlace] = useState<Place | undefined>(initial?.place ?? 'home');
  const [placeNote, setPlaceNote] = useState(initial?.placeNote ?? '');
  // A new entry starts in the last country picked on this device.
  const [country, setCountry] = useState<string | undefined>(() => (initial ? initial.country : (readPref('country') ?? undefined)));
  const [pickingCountry, setPickingCountry] = useState(false);
  const countries = useCountryChoices(country);
  const [duration, setDuration] = useState(initial?.duration != null ? String(initial.duration) : '');
  const [rating, setRating] = useState<number | undefined>(initial?.rating);
  const [color, setColor] = useState<Color | undefined>(initial?.color);
  const [perfect, setPerfect] = useState(initial?.perfect ?? false);
  const [note, setNote] = useState(initial?.note ?? '');
  const [attachment, setAttachment] = useState<Attachment>(() => initialAttachment(initial));
  const [sound, setSound] = useState<SoundValue>(() => initialSound(initial));
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Not mid-recording: the sound would be lost.
  const ready = !!type && !!size && !!place && (perfect || !!rating) && !!note.trim() && !recording;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const date = new Date(at);
    if (Number.isNaN(date.getTime())) return setError(t('log.invalidTime'));
    if (date.getTime() > Date.now() + 60_000) return setError(t('log.futureTime'));
    // iOS lets type="number" fields hold any text ("2,5", "5 min"): NaN would be refused by the rules.
    const mins = duration.trim() ? Number(duration.replace(',', '.')) : undefined;
    if (mins !== undefined && !Number.isFinite(mins)) return setError(t('log.invalidDuration'));
    setBusy(true);
    if (!initial && isCountry(country)) writePref('country', country);
    // The current photo goes when it is removed or replaced by a GIF.
    const photo = attachment.kind === 'photo' ? attachment.photo : attachment.kind === 'current' || !initial?.photo ? undefined : null;
    const recorded = sound.kind === 'new' ? sound.sound : sound.kind === 'current' || !initial?.sound ? undefined : null;
    onSave({
      at: date,
      // A Perfect always counts as smooth, rated 5/5.
      type: perfect ? 4 : type,
      size,
      place,
      placeNote: placeNote.trim() || undefined,
      country: isCountry(country) ? country : undefined,
      duration: mins !== undefined ? Math.min(180, Math.max(0, Math.round(mins))) : undefined,
      rating: perfect ? 5 : rating,
      color,
      perfect: perfect || undefined,
      note: note.trim(),
      gif: attachment.kind === 'gif' ? attachment.url : undefined,
    }, { photo, sound: recorded });
  }

  async function togglePerfect() {
    if (perfect) {
      setPerfect(false);
      // Back to the picker: keep what Perfect implied.
      setType(4);
      setRating(5);
      return;
    }
    const ok = await dialogs.confirm({
      title: t('log.perfect'),
      message: t('log.perfectConfirm'),
      confirmLabel: t('log.perfectYes'),
      gold: true,
    });
    if (ok) setPerfect(true);
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <div className="form-col">
        <section className="card form-what">
          <h2>{t('log.what')}</h2>
          {perfect ? (
            <div className="perfect-banner">
              <strong>{t('log.perfect')}</strong>
              <span>{t('log.perfectOn')}</span>
              <button type="button" className="link" onClick={togglePerfect}>
                {t('log.perfectUndo')}
              </button>
            </div>
          ) : (
            <button type="button" className="perfect-btn" onClick={togglePerfect}>
              <strong>{t('log.perfect')}</strong>
              <small>{t('log.perfectHint')}</small>
            </button>
          )}
          {!perfect && (
            <div>
              <span className="label">{t('log.type')}</span>
              <TypePicker value={type} onChange={setType} />
            </div>
          )}
          <div>
            <span className="label">{t('log.size')}</span>
            <Segmented options={sizeOptions} value={size} onChange={setSize} />
          </div>
          <div>
            <span className="label">{t('log.color')}</span>
            <ColorPicker value={color} onChange={setColor} />
          </div>
          {!perfect && (
            <div>
              <span className="label">{t('log.rating')}</span>
              <Segmented options={ratingOptions} value={rating} onChange={setRating} />
            </div>
          )}
        </section>
      </div>

      <div className="form-col">
        <section className="card form-when">
          <h2>{t('log.when')}</h2>
          <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} required aria-label={t('log.when')} />
        </section>

        <section className="card form-where">
          <h2>{t('log.where')}</h2>
          <div>
            <Segmented options={placeOptions} value={place} onChange={setPlace} columns={3} />
            <input
              className="mt"
              value={placeNote}
              onChange={(e) => setPlaceNote(e.target.value)}
              maxLength={60}
              placeholder={t('log.whereExactly')}
            />
          </div>
          <div>
            <span className="label">{t('log.country')}</span>
            <div className="country-chips">
              {countries.map((c) => (
                <button type="button" key={c.code} className={c.code === country ? 'on' : ''} aria-pressed={c.code === country} onClick={() => setCountry(c.code === country ? undefined : c.code)}>
                  {flag(c.code)} {c.name}
                </button>
              ))}
              <button type="button" onClick={() => setPickingCountry(true)}>
                {t('log.countryOther')}
              </button>
            </div>
            {pickingCountry && (
              <CountryPicker
                title={t('log.country')}
                selected={country ? [country] : []}
                onDone={([c]) => {
                  setCountry(c);
                  setPickingCountry(false);
                }}
                onClose={() => setPickingCountry(false)}
              />
            )}
          </div>
        </section>

        <section className="card form-extras">
          <h2>{t('log.extras')}</h2>
          <label>
            <span className="label">{t('log.duration')}</span>
            <input type="number" inputMode="numeric" min={0} max={180} value={duration} onChange={(e) => setDuration(e.target.value)} />
          </label>
          <label>
            <span className="label">{t('log.note')}</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={2} required />
          </label>
        </section>

        <section className="card form-picture">
          <h2>{t('log.picture')}</h2>
          <PictureField entry={initial} value={attachment} onChange={setAttachment} />
        </section>

        <section className="card form-sound">
          <h2>{t('sound.title')}</h2>
          <SoundField entry={initial} value={sound} onChange={setSound} onRecording={setRecording} />
        </section>
      </div>

      {error && <p className="error form-error">{error}</p>}
      <div className="save-bar">
        <button className="primary big save-btn" disabled={busy || !ready}>
          <span>{busy ? t('log.saving') : submitLabel}</span>
          {type && (
            <span className="save-score">
              {t('log.scorePreview', { score: fmtNum(baseScore(perfect ? { type: 4, rating: 5 } : { type, rating })) })}
            </span>
          )}
        </button>
      </div>
      {footer && <div className="form-footer">{footer}</div>}
    </form>
  );
}

/**
 * The country chips: the latest ones used, and the picked one. From the full history once it is
 * loaded, the feed's entries until then (the log page does not load the whole history).
 */
function useCountryChoices(current: string | undefined) {
  const { lang } = useI18n();
  const { me } = useSession();
  const { poops: history } = usePoops(false);
  const { poops: feed } = useFeed();
  const recent = useMemo(() => recentCountries(history ?? feed ?? [], me?.id ?? '', 4), [history, feed, me?.id]);
  const last = readPref('country');
  // A stable order, so a chip does not move when picked; one from "Other…" goes first.
  const codes = [...new Set([...recent, last].filter(isCountry))].slice(0, 4);
  if (isCountry(current) && !codes.includes(current)) codes.unshift(current);
  return codes.map((code) => ({ code, name: countryName(code, lang) }));
}
