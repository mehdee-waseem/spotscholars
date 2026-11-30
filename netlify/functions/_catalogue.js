// Turns the Campus France programme list into the compact rows the site uses.
// Shared by scripts/fetch-catalogue.mjs (build) and catalogue.js (live API).
export const clean = s => String(s || '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ')
  .trim();

// Campus France editors leave notes to themselves in some titles, e.g.
// "DECEMBRE 2026 A METTRE A JOUR DERNIERE MaJ JANVIER 2022 !! Master of …".
export const cleanTitle = s => clean(s)
  .replace(/^.*\b(?:A METTRE A JOUR|A REVOIR)\b.*?!+\s*/, '')
  .replace(/^PAS DE CODE FORMATION NI D'ACRONYME OU DE MAJUSCULES DANS INTITULE\s*/, '');

// Some website fields hold two addresses, or a space inside one address.
export const cleanUrl = s => {
  const first = String(s || '').trim().split(/\s*;\s*|\s+(?=[\w-]+\.[a-z])/i)[0].replace(/ /g, '%20');
  return /^https?:\/\//.test(first) && URL.canParse(first) ? first : '';
};

// Row: [id, title, institution index, level, fields, url, fee, length, national diploma, national fees, 100% English]
export function toRows(list, details = {}) {
  const insts = [], index = {};
  const rows = list.map(p => {
    const key = `${p.institutionLabel}|${p.institutionCity}|${p.regionId}`;
    if (!(key in index)) { index[key] = insts.length; insts.push([clean(p.institutionLabel), clean(p.institutionCity), p.regionId]); }
    const d = details[p.programId] || {};
    const fields = String(p.domainListid || '').split(',').filter(Boolean).map(x => Number(x) / 10000).join('.');
    return [p.programId, cleanTitle(p.programLabel), index[key], p.levelObtainedId, fields, d.url || '', d.fee || '', d.length || '', p.diplomaIsNational ? 1 : 0, p.hasNatfee === 1 ? 1 : 0, p.taughtenAll ? 1 : 0];
  });
  return { insts, rows };
}
