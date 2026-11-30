// Saves the official Erasmus Mundus catalogue to public/erasmus-mundus.json (prebuild).
// Every build reads the list (10 pages), so new programmes appear and removed ones go, and the
// details of the new ones. npm run sync-mundus-tags reads everything again, with the subjects
// and lengths (filters of the catalogue). That takes about 10 minutes.
// Sources: https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en
//          https://erasmus-plus.ec.europa.eu/projects (details of each programme)
import { readFile, writeFile } from 'node:fs/promises';
import { parseFilter, parseMundus, parseProject } from '../netlify/functions/_mundus.js';

const URL_ = 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en';
const CARD = 'https://ec.europa.eu/programmes/service/es/project/projectCard?projectId=workspace://SpacesStore/';
const PROJECT = 'https://ec.europa.eu/programmes/service/search/projectByReference/eplus2021/';
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; catalogue-sync)' };
const TAGS = process.argv.includes('--tags');
const wait = ms => new Promise(r => setTimeout(r, ms));
const OUT = new URL('../public/erasmus-mundus.json', import.meta.url);
// field -> [name of the select in the page, name of the filter in the address]
const FILTERS = {
  fields: ['open_vocabularies_studies_for_emjmd_studies_for_emjmd_project_node_oe_project_ewcms_vocabularies', 'studies_for_emjmd_studies_for_emjmd_project'],
  length: ['open_vocabularies_ects_duration_duration_emjmd_node_oe_project_ewcms_vocabularies', 'ects_duration_duration_emjmd']
};
const LABELS = { AI: 'Artificial intelligence', FOOD: 'Food', MECH: 'Mechanics', NUCL: 'Nuclear', QUANTIC: 'Quantum', SPACE: 'Space', WATER: 'Water', Agro: 'Agriculture', Geo: 'Geography', Med: 'Medicine', Psycology: 'Psychology' };
const nice = label => { const l = label.replace(/ \([A-Z]{2,3}\)$/, ''); return LABELS[l] || l; };
const EMPTY = { fields: [], length: '', about: '', unis: [], countries: [], call: null, until: '' };

async function page(params, n) {
  const p = new URLSearchParams({ ...params, page: n });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${URL_}?${p}`, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
      if (res.status === 429 && TAGS) {
        console.log('Too fast, waiting…');
        await wait(1000 * (Number(res.headers.get('retry-after')) || 30));
      }
      if (!res.ok) throw new Error(`${res.status} on page ${n}`);
      if (TAGS) await wait(4000);
      return await res.text();
    } catch (e) {
      if (attempt === (TAGS ? 8 : 2)) throw e;
      await wait(2000 * attempt);
    }
  }
}

async function all(params = {}) {
  const out = [];
  for (let n = 0; n < 40; n++) {
    const list = parseMundus(await page(params, n));
    if (out.length && list[0]?.id === out[0].id) break; // past the last page
    out.push(...list);
    if (list.length < 20) break;
  }
  return out;
}

async function getJson(url) {
  const res = await fetch(url, { headers: { ...HEADERS, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

async function details(project) {
  if (!project) return {};
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const json = await getJson(PROJECT + project);
      const id = json.projectDocuments?.[0]?.projectId;
      return parseProject(json, id && await getJson(CARD + id).catch(() => null)) || {};
    } catch (e) { console.log(`${project}: ${e.message}`); }
    await wait(5000 * attempt);
  }
  return {};
}

async function save(rows) {
  await writeFile(OUT, JSON.stringify({ source: URL_, updated: new Date().toISOString().slice(0, 10), count: rows.length, rows }));
}

try {
  let saved = null;
  try { saved = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
  const list = await all();
  if (list.length < 100) throw new Error('Unexpected catalogue format');
  const old = new Map((saved?.rows || []).map(r => [r.id, r]));
  const rows = [];
  for (const x of list) {
    const o = old.get(x.id);
    if (o?.unis?.length && !TAGS) { rows.push({ ...o, ...x }); continue; }
    rows.push({ ...EMPTY, ...o, ...x, ...(await details(x.project)) });
    await wait(300);
  }
  rows.sort((a, b) => a.title.localeCompare(b.title));
  await save(rows);
  console.log(`Erasmus Mundus: saved ${rows.length} programmes, ${rows.filter(r => r.unis.length).length} with details.`);
  if (TAGS) {
    const first = await page({}, 0);
    const tags = new Map(rows.map(r => [r.id, { fields: [], length: '' }]));
    for (const [key, [select, name]] of Object.entries(FILTERS)) {
      for (const { value, label } of parseFilter(first, select)) {
        const found = await all({ 'f[0]': `${name}:${value}` });
        if (found.length === list.length) throw new Error(`filter ignored: ${label}`);
        console.log(`${key}: ${nice(label)} (${found.length})`);
        for (const { id } of found) {
          const t = tags.get(id);
          if (t) key === 'length' ? t.length = label : t.fields.push(nice(label));
        }
      }
    }
    for (const r of rows) Object.assign(r, tags.get(r.id), { fields: tags.get(r.id).fields.sort() });
    await save(rows);
    console.log('Tags saved.');
  }
} catch (e) {
  console.warn(`Erasmus Mundus sync stopped (${e.message}). Keeping the existing data.`);
}
