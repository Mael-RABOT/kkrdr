import { useMemo, useState } from 'react';
import { flag, searchCountries } from '../countries';
import { useI18n, useT } from '../i18n';
import Modal from './Modal';

interface Props {
  title: string;
  /** Selected countries. One pick closes the picker unless `multiple`. */
  selected: string[];
  multiple?: boolean;
  onDone: (codes: string[]) => void;
  onClose: () => void;
}

/** Every country in a searchable list, in a popup. */
export default function CountryPicker({ title, selected, multiple, onDone, onClose }: Props) {
  const t = useT();
  const { lang } = useI18n();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(() => new Set(selected));
  const list = useMemo(() => searchCountries(search, lang), [search, lang]);

  function toggle(code: string) {
    if (!multiple) return onDone([code]);
    const next = new Set(picked);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setPicked(next);
  }

  return (
    <Modal onClose={onClose} className="country-picker">
      <h2>{title}</h2>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('country.search')}
        aria-label={t('country.search')}
        data-autofocus
      />
      <ul className="country-list">
        {list.map((c) => (
          <li key={c.code}>
            <button type="button" className={picked.has(c.code) ? 'on' : ''} aria-pressed={picked.has(c.code)} onClick={() => toggle(c.code)}>
              <span className="country-flag" aria-hidden>
                {flag(c.code)}
              </span>
              <span>{c.name}</span>
              {picked.has(c.code) && <span className="country-check">✓</span>}
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="muted">{t('country.none')}</li>}
      </ul>
      <div className="modal-actions">
        <button type="button" onClick={onClose}>
          {t('common.cancel')}
        </button>
        {multiple && (
          <button type="button" className="primary" onClick={() => onDone([...picked])}>
            {t('common.ok')}
          </button>
        )}
      </div>
    </Modal>
  );
}
