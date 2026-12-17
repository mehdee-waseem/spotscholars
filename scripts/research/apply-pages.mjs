// Research helper, run by hand (not part of the build).
// Reads a JSON list of { key, url } and, for each page, saves the sentences that talk
// about applying, deadlines, Études en France and fees, plus the same for up to two
// "how to apply" links on the same site. A person then checks every result on the
// official page before anything goes into src/data/.
//
//   node --use-system-ca scripts/research/apply-pages.mjs <in.json> <out.json>
// (--use-system-ca: some university sites need the Windows/macOS certificate store.)
//
// Polite by design: one request at a time per site, a pause between requests,
// robots.txt respected, a clear User-Agent.
import { readFile, writeFile } from 'node:fs/promises';

const UA = 'SpotScholars research (student guide; https://spotscholars.netlify.app)';
const PAUSE_MS = 1500;
const SITES_AT_ONCE = 8;
const KEYWORDS = /deadline|date limite|apply|application|candidat|admission|études en france|etudes en france|campus france|\beef\b|ecandidat|mon ?master|tuition|fees?\b|frais|droits d'inscription|€|euros?\b|open(s|ing)? (on|from)|session|round/i;
const APPLY_LINK = /apply|application|admission|candidat|how to|inscription/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));

export function pageText(html) {
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|li|h\d|div|tr|td)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#039;|&rsquo;/g, "'").replace(/&eacute;/g, 'é')
    .replace(/[ \t]+/g, ' ');
}

export function keySentences(text, max = 40) {
  const seen = new Set();
  const out = [];
  for (const line of text.split(/\n|(?<=[.!?])\s+/)) {
    const s = line.trim();
    if (s.length < 12 || s.length > 400 || !KEYWORDS.test(s) || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

export function applyLinks(html, base) {
  const links = [];
  for (const m of html.matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const label = pageText(m[2]).trim();
    if (!APPLY_LINK.test(label) && !APPLY_LINK.test(m[1])) continue;
    try {
      const u = new URL(m[1], base);
      if (u.host === new URL(base).host && /^https?:$/.test(u.protocol) && !/\.(pdf|jpg|png|docx?)$/i.test(u.pathname)) links.push(u.href);
    } catch { /* bad href */ }
  }
  return [...new Set(links)].slice(0, 2);
}

const robots = {};
async function allowed(url) {
  const { origin, pathname } = new URL(url);
  robots[origin] ??= fetch(origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) })
    .then(r => (r.ok ? r.text() : ''))
    .catch(() => '')
    .then(txt => {
      const rules = [];
      let applies = false;
      for (const raw of txt.split('\n')) {
        const [k, ...v] = raw.split(':');
        const key = k.trim().toLowerCase(), val = v.join(':').trim();
        if (key === 'user-agent') applies = val === '*';
        else if (applies && key === 'disallow' && val) rules.push(val);
      }
      return rules;
    });
  return !(await robots[origin]).some(rule => pathname.startsWith(rule));
}

async function get(url) {
  if (!(await allowed(url))) return { url, error: 'blocked by robots.txt' };
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en,fr;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { url, error: `HTTP ${res.status}` };
    return { url: res.url, html: await res.text() };
  } catch (e) {
    return { url, error: e.name === 'TimeoutError' ? 'timeout' : e.message };
  }
}

async function main() {
  const [input, output] = process.argv.slice(2);
  const results = await readFile(output, 'utf8').then(JSON.parse).catch(() => ({}));
  const items = JSON.parse(await readFile(input, 'utf8')).filter(it => !results[it.key] || results[it.key].error); // resume, and retry failures
  const save = () => writeFile(output, JSON.stringify(results, null, 1));
  const bySite = {};
  for (const it of items) (bySite[new URL(it.url).host] ??= []).push(it);
  const queues = Object.values(bySite).sort((a, b) => b.length - a.length); // big sites first
  let done = 0;
  async function worker() {
    for (let q; (q = queues.shift()); ) {
      for (const it of q) {
        const page = await get(it.url);
        const r = (results[it.key] = { url: it.url, finalUrl: page.url, error: page.error, sentences: [], extra: [] });
        if (page.html) {
          r.sentences = keySentences(pageText(page.html));
          for (const link of applyLinks(page.html, page.url)) {
            await sleep(PAUSE_MS);
            const sub = await get(link);
            if (sub.html) r.extra.push({ url: sub.url, sentences: keySentences(pageText(sub.html), 25) });
          }
        }
        if (++done % 25 === 0) { console.log(`${done}/${items.length}`); await save(); }
        await sleep(PAUSE_MS);
      }
    }
  }
  await Promise.all(Array.from({ length: SITES_AT_ONCE }, worker));
  await save();
  console.log(`Saved ${Object.keys(results).length} pages to ${output}`);
}

if (process.argv[1]?.endsWith('apply-pages.mjs')) await main();
