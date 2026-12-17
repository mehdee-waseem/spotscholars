// Research helper, run by hand (not part of the build).
// Visits each institution's own site, follows its "programmes taught in English" /
// "international master's" links one level deep, and saves every link or heading that
// looks like a Master's programme title. A second step compares them with what
// SpotScholars already lists; a person then checks each new one on the official page.
//
//   node --use-system-ca scripts/research/discover-programmes.mjs <seeds.json> <out.json>
//   seeds.json = [{ key, name, url }]
import { readFile, writeFile } from 'node:fs/promises';
import { pageText } from './apply-pages.mjs';

const UA = 'SpotScholars research (student guide; https://spotscholars.netlify.app)';
const PAUSE_MS = 1500;
const SITES_AT_ONCE = 8;
const LISTING = /taught in english|in english|english[- ]taught|international (master|program)|master'?s? (degree|program)|msc|graduate (school|program)|programmes?|programs?|formations?|offre de formation|study|studies/i;
const PROGRAMME = /\b(master'?s?|msc|m\.sc|mastère|m1|m2|joint master|graduate programme)\b/i;
const NOT_A_TITLE = /^(master'?s?( degrees?| programmes?)?|msc|programmes?|apply|read more|learn more|en savoir plus|see more|discover)$/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const site = host => host.split('.').slice(-2).join('.');

async function get(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en,fr;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { url, error: `HTTP ${res.status}` };
    return { url: res.url, html: await res.text() };
  } catch (e) {
    return { url, error: e.name === 'TimeoutError' ? 'timeout' : e.cause?.code || e.message };
  }
}

export function links(html, base) {
  const out = [];
  for (const m of html.matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const text = pageText(m[2]).replace(/\s+/g, ' ').trim();
    try {
      const u = new URL(m[1], base);
      if (/^https?:$/.test(u.protocol) && !/\.(pdf|jpe?g|png|docx?|zip)$/i.test(u.pathname)) out.push({ text, url: u.href });
    } catch { /* bad href */ }
  }
  return out;
}

export function programmeTitles(html, base) {
  const found = [];
  for (const l of links(html, base)) if (PROGRAMME.test(l.text) && l.text.length >= 12 && l.text.length <= 160 && !NOT_A_TITLE.test(l.text)) found.push(l);
  for (const m of html.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/gi)) {
    const text = pageText(m[1]).replace(/\s+/g, ' ').trim();
    if (PROGRAMME.test(text) && text.length >= 12 && text.length <= 160 && !NOT_A_TITLE.test(text)) found.push({ text, url: base });
  }
  return found;
}

async function main() {
  const [input, output] = process.argv.slice(2);
  const seeds = JSON.parse(await readFile(input, 'utf8'));
  const results = {};
  const queue = [...seeds];
  async function worker() {
    for (let s; (s = queue.shift()); ) {
      const r = (results[s.key] = { name: s.name, seed: s.url, pages: [], titles: [], errors: [] });
      const first = await get(s.url);
      if (!first.html) { r.errors.push(`${s.url}: ${first.error}`); continue; }
      const home = site(new URL(first.url).host);
      const listing = links(first.html, first.url)
        .filter(l => site(new URL(l.url).host) === home && LISTING.test(l.text + ' ' + l.url))
        .sort((a, b) => /english|international/i.test(b.text + b.url) - /english|international/i.test(a.text + a.url));
      const pages = [first, ...[...new Map(listing.map(l => [l.url, l])).values()].slice(0, 8)];
      for (const [i, p] of pages.entries()) {
        const page = i === 0 ? p : (await sleep(PAUSE_MS), await get(p.url));
        if (!page.html) { r.errors.push(`${p.url}: ${page.error}`); continue; }
        r.pages.push(page.url);
        r.titles.push(...programmeTitles(page.html, page.url).map(t => ({ ...t, page: page.url })));
      }
      r.titles = [...new Map(r.titles.map(t => [t.text.toLowerCase(), t])).values()];
      console.log(`${s.key}: ${r.titles.length} titles from ${r.pages.length} pages`);
    }
  }
  await Promise.all(Array.from({ length: SITES_AT_ONCE }, worker));
  await writeFile(output, JSON.stringify(results, null, 1));
}

if (process.argv[1]?.endsWith('discover-programmes.mjs')) await main();
