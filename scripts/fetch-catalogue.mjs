// Downloads the Campus France "Taught in English" catalogue and saves a compact copy
// to public/catalogue.json. Runs automatically before every `npm run build` (prebuild),
// so each Netlify deploy ships fresh data.
//
// If Campus France can't be reached, the existing file is kept and the build continues.
// Source: https://taughtie.campusfrance.org/tiesearch/#/catalog
import { readFile, writeFile } from 'node:fs/promises';
import { clean, cleanUrl, toRows } from '../netlify/functions/_catalogue.js';

// Programme pages that moved: Campus France still lists the old address.
const MOVED = JSON.parse(await readFile(new URL('./moved-links.json', import.meta.url), 'utf8'));

const API = 'https://tie-api.campusfrance.org';
const OUT = new URL('../public/catalogue.json', import.meta.url);
const CONCURRENCY = 6;
const TIMEOUT_MS = 20000;

async function getJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json', 'User-Agent': 'SpotScholars catalogue sync' } });
    if (!res.ok) throw new Error(`${res.status} on ${url}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

// A programme page is dead if it is gone (404/410), says "Formation introuvable", or its
// domain no longer exists. Blocks (403), timeouts and server errors may be temporary: keep those.
async function isDead(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' } });
    if (res.status === 404 || res.status === 410) return true;
    return /<title>[^<]*introuvable/i.test(await res.text());
  } catch (e) {
    return e.cause?.code === 'ENOTFOUND';
  }
}

// Replaces dead programme pages with the school's home page (or no link if that is dead too).
// Works host by host, two requests at a time, so no school's server is flooded.
async function fixDeadLinks(details) {
  const verdict = {};
  const check = url => (verdict[url] ??= isDead(url));
  const hosts = {};
  for (const d of Object.values(details)) if (d.url) (hosts[new URL(d.url).host] ??= []).push(d);
  const queues = Object.values(hosts);
  let i = 0, dead = 0;
  await Promise.all(Array.from({ length: 40 }, async () => {
    while (i < queues.length) {
      const q = queues[i++];
      await Promise.all([0, 1].map(async () => {
        while (q.length) {
          const d = q.pop();
          if (!(await check(d.url))) continue;
          dead++;
          const home = d.website && new URL(d.website).origin + '/';
          d.url = home && !(await check(home)) ? home : '';
        }
      }));
    }
  }));
  console.log(`${dead} programme pages are dead; linked to the school's home page instead.`);
}

async function main() {
  const list = (await getJson(`${API}/sgetprograms/1`)).programs;
  if (!Array.isArray(list) || list.length < 100) throw new Error('Unexpected catalogue format');
  console.log(`Catalogue: ${list.length} programmes. Fetching details…`);

  const details = {};
  let i = 0, failed = 0;
  async function worker() {
    while (i < list.length) {
      const id = list[i++].programId;
      try {
        const d = await getJson(`${API}/sgetprogram/${id}`);
        const p = d.program || d;
        const url = cleanUrl(p.webdiploma || p.website);
        details[id] = {
          url: MOVED[url] || url,
          website: cleanUrl(p.website),
          fee: clean(p.fee).slice(0, 90),
          length: clean(p.lengthProgram).slice(0, 40)
        };
      } catch {
        failed++;
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  await fixDeadLinks(details);
  const { insts, rows } = toRows(list, details);
  const out = { source: 'Campus France — Taught in English catalogue', updated: new Date().toISOString().slice(0, 10), complete: true, count: rows.length, insts, rows };
  await writeFile(OUT, JSON.stringify(out));
  console.log(`Saved ${rows.length} programmes from ${insts.length} institutions (${failed} details unavailable).`);
}

main().catch(async err => {
  let kept = 'none';
  try { kept = JSON.parse(await readFile(OUT, 'utf8')).count; } catch {}
  console.warn(`Catalogue sync skipped (${err.message}). Keeping existing file (${kept} programmes); the site will load the live list instead.`);
});
