// Saves the official Erasmus Mundus catalogue to public/erasmus-mundus.json (prebuild).
// Every build reads the list (10 pages), so new programmes appear and removed ones go.
// Their tags (subject, country, length, year) come from the catalogue's filters. That takes
// about 10 minutes, so it only happens with: npm run sync-mundus-tags
// Source: https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en
import { readFile, writeFile } from 'node:fs/promises';
import { parseFilter, parseMundus } from '../netlify/functions/_mundus.js';

const URL_ = 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en';
const TAGS = process.argv.includes('--tags');
const wait = ms => new Promise(r => setTimeout(r, ms));
const OUT = new URL('../public/erasmus-mundus.json', import.meta.url);
const FILTERS = {
  countries: 'oe_project_locations_country',
  fields: 'open_vocabularies_studies_for_emjmd_studies_for_emjmd_project_node_oe_project_ewcms_vocabularies',
  length: 'open_vocabularies_ects_duration_duration_emjmd_node_oe_project_ewcms_vocabularies',
  years: 'open_vocabularies_years_for_emjmd_selection_year_emjmd_node_oe_project_ewcms_vocabularies'
};

async function page(params, n) {
  const p = new URLSearchParams({ ...params, page: n });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${URL_}?${p}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; catalogue-sync)' }, signal: AbortSignal.timeout(30000) });
      if (res.status === 429) console.log('Too fast, waiting…');
      if (res.status === 429) await wait(1000 * (Number(res.headers.get('retry-after')) || 30)); // too fast
      if (!res.ok) throw new Error(`${res.status} on page ${n}`);
      if (TAGS) await wait(1500);
      return await res.text();
    } catch (e) {
      if (attempt === (TAGS ? 6 : 2)) throw e;
      await wait(2000 * attempt);
    }
  }
}

async function all(params = {}) {
  const out = [];
  for (let n = 0; n < 40; n++) {
    const html = await page(params, n);
    const list = parseMundus(html);
    if (out.length && list[0]?.id === out[0].id) break; // past the last page
    out.push(...list);
    if (list.length < 20) break;
  }
  return out;
}

try {
  let saved = null;
  try { saved = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
  const list = await all();
  if (list.length < 100) throw new Error('Unexpected catalogue format');
  const rows = list.map(x => ({ ...x, countries: [], fields: [], length: '', years: [] }));
  const byId = new Map(rows.map(r => [r.id, r]));
  if (!TAGS) {
    for (const old of saved?.rows || []) if (byId.has(old.id)) Object.assign(byId.get(old.id), { countries: old.countries, fields: old.fields, length: old.length, years: old.years });
  } else {
    const first = await page({}, 0);
    const jobs = Object.entries(FILTERS).flatMap(([key, name]) => parseFilter(first, name).map(o => ({ key, name, ...o })));
    for (const { key, name, value, label } of jobs) {
      const found = await all({ [`${name}[]`]: value });
      console.log(`${key}: ${label} (${found.length})`);
      for (const { id } of found) {
        const row = byId.get(id);
        if (!row) continue;
        if (key === 'length') row.length = label; else row[key].push(key === 'countries' ? value : label);
      }
    }
    for (const r of rows) for (const k of ['countries', 'fields', 'years']) r[k].sort();
  }
  rows.sort((a, b) => a.title.localeCompare(b.title));
  await writeFile(OUT, JSON.stringify({ source: URL_, updated: new Date().toISOString().slice(0, 10), count: rows.length, rows }));
  console.log(`Erasmus Mundus: saved ${rows.length} programmes.`);
} catch (e) {
  console.warn(`Erasmus Mundus sync skipped (${e.message}). Keeping the existing file.`);
}
