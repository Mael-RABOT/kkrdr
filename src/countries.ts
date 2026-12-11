import type { Poop } from './types';

/**
 * Every country (ISO 3166-1 alpha-2) with its numeric code, the id world-atlas gives its shape.
 * Kosovo (XK) has no numeric code: its shape is found by name.
 */
const TABLE =
  'AF004 AX248 AL008 DZ012 AS016 AD020 AO024 AI660 AQ010 AG028 AR032 AM051 AW533 AU036 AT040 AZ031 ' +
  'BS044 BH048 BD050 BB052 BY112 BE056 BZ084 BJ204 BM060 BT064 BO068 BQ535 BA070 BW072 BV074 BR076 ' +
  'IO086 BN096 BG100 BF854 BI108 CV132 KH116 CM120 CA124 KY136 CF140 TD148 CL152 CN156 CX162 CC166 ' +
  'CO170 KM174 CG178 CD180 CK184 CR188 CI384 HR191 CU192 CW531 CY196 CZ203 DK208 DJ262 DM212 DO214 ' +
  'EC218 EG818 SV222 GQ226 ER232 EE233 SZ748 ET231 FK238 FO234 FJ242 FI246 FR250 GF254 PF258 TF260 ' +
  'GA266 GM270 GE268 DE276 GH288 GI292 GR300 GL304 GD308 GP312 GU316 GT320 GG831 GN324 GW624 GY328 ' +
  'HT332 HM334 VA336 HN340 HK344 HU348 IS352 IN356 ID360 IR364 IQ368 IE372 IM833 IL376 IT380 JM388 ' +
  'JP392 JE832 JO400 KZ398 KE404 KI296 KP408 KR410 KW414 KG417 LA418 LV428 LB422 LS426 LR430 LY434 ' +
  'LI438 LT440 LU442 MO446 MG450 MW454 MY458 MV462 ML466 MT470 MH584 MQ474 MR478 MU480 YT175 MX484 ' +
  'FM583 MD498 MC492 MN496 ME499 MS500 MA504 MZ508 MM104 NA516 NR520 NP524 NL528 NC540 NZ554 NI558 ' +
  'NE562 NG566 NU570 NF574 MK807 MP580 NO578 OM512 PK586 PW585 PS275 PA591 PG598 PY600 PE604 PH608 ' +
  'PN612 PL616 PT620 PR630 QA634 RE638 RO642 RU643 RW646 BL652 SH654 KN659 LC662 MF663 PM666 VC670 ' +
  'WS882 SM674 ST678 SA682 SN686 RS688 SC690 SL694 SG702 SX534 SK703 SI705 SB090 SO706 ZA710 GS239 ' +
  'SS728 ES724 LK144 SD729 SR740 SJ744 SE752 CH756 SY760 TW158 TJ762 TZ834 TH764 TL626 TG768 TK772 ' +
  'TO776 TT780 TN788 TR792 TM795 TC796 TV798 UG800 UA804 AE784 GB826 US840 UM581 UY858 UZ860 VU548 ' +
  'VE862 VN704 VG092 VI850 WF876 EH732 YE887 ZM894 ZW716 XK';

const entries = TABLE.split(' ').map((s) => [s.slice(0, 2), s.slice(2)] as const);

export const COUNTRY_CODES: readonly string[] = entries.map(([a]) => a);

/** Numeric code (as world-atlas writes it, e.g. "004") to alpha-2. */
export const BY_NUMERIC: ReadonlyMap<string, string> = new Map(entries.filter(([, n]) => n).map(([a, n]) => [n, a]));

/** world-atlas shapes without an id, by name. */
export const BY_SHAPE_NAME: Readonly<Record<string, string>> = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };

/** Roughly how many countries there are, for "N / 195". */
export const WORLD_COUNT = 195;

const CODE = /^[A-Z]{2}$/;

export function isCountry(code: string | null | undefined): code is string {
  return !!code && CODE.test(code) && COUNTRY_CODES.includes(code);
}

const namers = new Map<string, Intl.DisplayNames>();

/** The country's name in the app's language; the code if the browser does not know it. */
export function countryName(code: string, lang: string): string {
  let n = namers.get(lang);
  if (!n) namers.set(lang, (n = new Intl.DisplayNames([lang], { type: 'region' })));
  try {
    return n.of(code) ?? code;
  } catch {
    return code;
  }
}

/** The flag emoji: two regional indicator letters. */
export function flag(code: string): string {
  return String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

/** Search without case or accents: "cote" finds Côte d'Ivoire. */
function fold(s: string) {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** Every country sorted by name, those matching `search` (name or code) only. */
export function searchCountries(search: string, lang: string): { code: string; name: string }[] {
  const q = fold(search.trim());
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code, lang) }))
    .filter((c) => !q || fold(c.name).includes(q) || c.code.toLowerCase() === q)
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

/** The countries a user logged in, most recent first, at most `n`. */
export function recentCountries(poops: readonly Poop[], userId: string, n = 4): string[] {
  const out: string[] = [];
  for (const p of [...poops].sort((a, b) => b.at.getTime() - a.at.getTime())) {
    if (p.userId !== userId || !p.country || out.includes(p.country)) continue;
    out.push(p.country);
    if (out.length >= n) break;
  }
  return out;
}

export interface Visit {
  /** Entries logged there. */
  count: number;
  /** Listed as visited before kkrdr. */
  before: boolean;
}

/** Where a user pooped: their logged entries and the countries they listed from before kkrdr. */
export function visitedCountries(poops: readonly Poop[], userId: string, before: readonly string[] = []): Map<string, Visit> {
  const m = new Map<string, Visit>();
  for (const c of before) m.set(c, { count: 0, before: true });
  for (const p of poops) {
    if (p.userId !== userId || !p.country) continue;
    const v = m.get(p.country) ?? { count: 0, before: false };
    v.count++;
    m.set(p.country, v);
  }
  return m;
}
