// Country names <-> ISO codes, shared by the Erasmus+ functions and the pages.
const CODES = 'AD AE AF AG AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BL BN BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GH GL GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PM PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TD TF TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WF WS XK YE ZA ZM ZW'.split(' ');

const SHOWN = { online: 'Online', PS: 'Palestine', CZ: 'Czechia', BA: 'Bosnia and Herzegovina' };
const en = new Intl.DisplayNames('en', { type: 'region' });
export const countryName = code => SHOWN[code] || en.of(code);

const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();

// Sources use their own spellings, and two EU codes that are not ISO (EL, UK).
const ALIAS = { EL: 'GR', UK: 'GB' };
const NAMES = new Map(Object.entries({
  'belgium de': 'BE', 'belgium fl': 'BE', 'belgium fr': 'BE', 'czech republic': 'CZ', 'slovak republic': 'SK', turkey: 'TR', turkiye: 'TR',
  'republic of north macedonia': 'MK', 'kosovo un resolution': 'XK', kosovo: 'XK', palestine: 'PS', 'bosnia and herzegovina': 'BA',
  'cote d ivoire': 'CI', 'the netherlands': 'NL', uk: 'GB'
}));
for (const locale of ['en', 'es', 'pl', 'uk', 'hy']) {
  const names = new Intl.DisplayNames(locale, { type: 'region' });
  for (const c of CODES) { const n = plain(names.of(c) || ''); if (n && !NAMES.has(n)) NAMES.set(n, c); }
}

export const countryCode = s => {
  const t = String(s || '').trim();
  const iso = ALIAS[t] || t;
  return CODES.includes(iso) ? iso : NAMES.get(plain(t)) || '';
};

// The flag of Poland -> PL
export const flagCodes = s => [...String(s).matchAll(/[\u{1F1E6}-\u{1F1FF}]{2}/gu)]
  .map(m => [...m[0]].map(c => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 65)).join(''))
  .map(countryCode).filter(Boolean);
