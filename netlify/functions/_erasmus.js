// Collects open Erasmus+ calls from public sources and turns them into one format.
// Shared by scripts/fetch-erasmus.mjs (copy saved at build) and erasmus.js (live API).
//
// Short projects: SALTO European Training Calendar (official), Youth Works Hub and public
// Telegram channels.
// Volunteering:   European Youth Portal, European Solidarity Corps (official).
import { countryCode, countryName, flagCodes } from '../../src/lib/countries.js';
import { isOpen } from '../../src/lib/erasmus.js';

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; catalogue-sync)' };
const DAY = 864e5;
export const today = () => new Date().toISOString().slice(0, 10);

async function get(url, timeout = 8000) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`${res.status} on ${url}`);
  return res;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', euro: '€', bull: '•' };
export const decode = s => String(s || '')
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
export const text = html => decode(String(html || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
export const short = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';

// The site never republishes personal contacts.
export const noContacts = s => s.replace(/https?:\/\/\S+|www\.\S+/g, '').replace(/\S+@\S+\.\w+/g, '').replace(/\+\d[\d\s().-]{7,}\d/g, '').replace(/\s+/g, ' ').trim();

// ---------- dates ----------
const MONTHS = [ // English, Spanish, Polish, Ukrainian, Armenian, Greek, Bulgarian
  ['jan', 'ene', 'sty', 'січ', 'հունվ', 'ιαν', 'яну'], ['feb', 'lut', 'лют', 'փետ', 'φεβ', 'фев'], ['mar', 'бер', 'մարտ', 'μάρ', 'μαρ', 'мар'],
  ['apr', 'abr', 'kwi', 'квіт', 'ապր', 'απρ', 'апр'], ['may', 'maj', 'трав', 'մայ', 'μάι', 'μαΐ', 'μαι', 'май'], ['jun', 'cze', 'черв', 'հունիս', 'ιούν', 'ιουν', 'юни'],
  ['jul', 'lip', 'лип', 'հուլ', 'ιούλ', 'ιουλ', 'юли'], ['aug', 'ago', 'sie', 'серп', 'օգոս', 'αύγ', 'αυγ', 'авг'], ['sep', 'wrz', 'вер', 'սեպ', 'σεπ', 'сеп'],
  ['oct', 'paź', 'paz', 'жовт', 'հոկ', 'οκτ', 'окт'], ['nov', 'lis', 'лист', 'նոյ', 'νοέ', 'νοε', 'ное'], ['dec', 'dic', 'gru', 'груд', 'դեկ', 'δεκ', 'дек']
];
const month = w => MONTHS.findIndex(list => list.some(p => w.toLowerCase().startsWith(p))) + 1;
const iso = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31) ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';

const DASH = '\\s*(?:-|–|—|to|al?|do|until)\\s*';
const W = '(\\p{L}{3,})\\.?';
const D = '(\\d{1,2})(?:st|nd|rd|th)?';
const Y = '(?:,?\\s*(?:de\\s+)?(20\\d\\d))?';
const RANGES = [
  // 29 October 2026 - 4 November 2026, or without the first year
  [new RegExp(`${D}\\s+(?:de\\s+)?${W}${Y}${DASH}${D}\\s+(?:de\\s+)?${W}${Y}`, 'u'), m => [m[1], month(m[2]), m[3], m[4], month(m[5]), m[6]]],
  // 24-30 November 2026
  [new RegExp(`${D}${DASH}${D}\\s+(?:de\\s+)?${W}${Y}`, 'u'), m => [m[1], month(m[3]), '', m[2], month(m[3]), m[4]]],
  // January 27 - February 3, 2027
  [new RegExp(`${W}\\s+${D}${Y}${DASH}${W}\\s+${D}${Y}`, 'u'), m => [m[2], month(m[1]), m[3], m[5], month(m[4]), m[6]]],
  // January 17-22, 2027
  [new RegExp(`${W}\\s+${D}${DASH}${D}${Y}`, 'u'), m => [m[2], month(m[1]), '', m[3], month(m[1]), m[4]]],
  // 01.02.2027 - 09.02.2027, or 01.02 - 09.02.2027
  [/(\d{1,2})[./](\d{1,2})(?:[./](20\d\d))?\s*[-–—]\s*(\d{1,2})[./](\d{1,2})[./](20\d\d)/, m => [m[1], +m[2], m[3], m[4], +m[5], m[6]]],
  // 08-17.12.2026
  [/(\d{1,2})\s*[-–—]\s*(\d{1,2})[./](\d{1,2})[./](20\d\d)/, m => [m[1], +m[3], '', m[2], +m[3], m[4]]]
];

// A year that is not written is the next one that makes sense after `base` (the post date).
const guess = (y, m, d, base) => y ? iso(+y, m, +d) : [0, 1].map(n => iso(+base.slice(0, 4) + n, m, +d)).find(x => x >= base) || '';

// "20-28 January 2027" -> ['2027-01-20', '2027-01-28']
export function dateRange(s, base = today()) {
  for (const [re, read] of RANGES) {
    const m = re.exec(s);
    if (!m) continue;
    const [d1, m1, y1, d2, m2, y2] = read(m);
    if (!m1 || !m2) continue;
    const end = guess(y2 || y1, m2, d2, base);
    if (!end) continue;
    let start = iso(y1 || +end.slice(0, 4), m1, +d1);
    if (start > end && !y1) start = iso(+end.slice(0, 4) - 1, m1, +d1);
    if (start && start <= end) return [start, end];
  }
  return null;
}

export function oneDate(s, base = today()) {
  let m = /(\d{1,2})[./](\d{1,2})[./](20\d\d)/.exec(s);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = new RegExp(`${D}\\s+(?:de\\s+)?${W}${Y}`, 'u').exec(s);
  if (m && month(m[2])) return guess(m[3], month(m[2]), m[1], base);
  m = new RegExp(`${W}\\s+${D}${Y}`, 'u').exec(s);
  return m && month(m[1]) ? guess(m[3], month(m[1]), m[2], base) : '';
}

export const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / DAY) + 1;

// ---------- cost ----------
// '' = not stated, 0 = free, 40 = fee in euros, 'fee' = there are conditions: read the text
export function fee(s) {
  const t = String(s || '');
  const amount = Number((/(\d+)(?:[.,]\d\d?)?\s*-?\s*(?:€|eur\b|euros?\b|евро)/i.exec(t) || /(?:€|\beur)\s*(\d+)/i.exec(t) || [])[1]);
  const free = /^\s*(?:no|none|free|no fees?)\b|\bno\s+(?:participation |participants? |course )?fees?\b|(?:not|without) (?:have |charge |expect |require )?(?:any |a )?(?:participation |course )?fee|(?:is|entirely|completely) free\b|free of charge|no hay cuota|brak opłat/i.test(t);
  const depends = /\bvar(?:y|ies)\b|tiered|\bexcept\b|nevertheless|however/i.test(t);
  if (depends || (free && amount)) return 'fee';
  if (free || amount === 0) return 0;
  return amount || (/\bfee\b|contribution/i.test(t) ? 'fee' : '');
}

// ---------- SALTO European Training Calendar ----------
// The calendar shows 10 results per page. Its robots.txt does not want page links
// (b_offset) crawled, so we use the deadline filter of the search form instead.
const SALTO = 'https://www.salto-youth.net/tools/european-training-calendar/browse/';
const SALTO_TYPES = [1, 2, 3, 4, 8, 9];

function saltoUrl(from, to, type) {
  const p = new URLSearchParams();
  for (const [k, d] of [['after', from], ['before', to]]) {
    const [y, m, dd] = d.split('-').map(Number);
    p.set(`b_application_deadline_${k}_day`, dd); p.set(`b_application_deadline_${k}_month`, m); p.set(`b_application_deadline_${k}_year`, y);
  }
  if (type) p.set('b_activity_type', type);
  return `${SALTO}?${p}`;
}

// Names, plus the groups ("Erasmus+ Youth Programme countries") spelled out in tooltips.
export function saltoCountries(html) {
  const tips = [...html.matchAll(/title="([^"]*)"/g)].map(m => m[1]).join(',');
  return [...new Set(`${text(html)},${decode(tips)}`.split(',').map(countryCode).filter(Boolean))];
}

export function parseSaltoList(html) {
  return html.split('result-container').slice(1).map(c => {
    const pick = re => text((re.exec(c) || [])[1]);
    const link = /href="(https:\/\/www\.salto-youth\.net\/tools\/european-training-calendar\/training\/[^"]+)"/.exec(c);
    const id = link && /\.(\d+)\/$/.exec(link[1])?.[1];
    const when = pick(/<p class="h5">([\s\S]*?)<\/p>/);
    const [start, end = start] = dateRange(when) || [oneDate(when)];
    const place = pick(/microcopy mrgn-btm-17">([\s\S]*?)<\/p>/);
    const type = pick(/tool-item-category">([\s\S]*?)<\/span>/), title = pick(/class="link fakelink">([\s\S]*?)<\/a>/);
    const online = /\bonline\b|\bzoom\b|virtual/i.test(place) || /e-learning/i.test(type) || /^webinar/i.test(title);
    if (!id || !start) return null;
    return {
      id: `s${id}`, src: 'SALTO', url: decode(link[1]),
      type, title,
      town: online ? '' : place.split(',').map(p => p.trim()).filter(p => p && !countryCode(p)).join(', '),
      country: online ? 'online' : countryCode(place.split(',').pop()),
      start, end, days: daysBetween(start, end),
      deadline: oneDate(pick(/h3 mrgn-btm-2">([\s\S]*?)<\/p>/)),
      from: saltoCountries((/tightened-bodycopy">([\s\S]*?)<\/div>/.exec(c) || [])[1] || ''),
      text: short(noContacts(pick(/mrgn-btm-22 h5">([\s\S]*?)<\/p>/)), 260)
    };
  }).filter(Boolean);
}

export function parseSaltoDetails(html) {
  const pick = re => text((re.exec(html) || [])[1]);
  const cost = h => noContacts(pick(new RegExp(`>${h}</h4>\\s*<div class="wysiwyg[^"]*">([\\s\\S]*?)</div>`))).replace(/^(?:n\/a|not applicable|not the case|[-–.]+)$/i, '');
  const feeText = cost('Participation fee');
  return {
    fee: fee(feeText),
    cost: short(feeText, 170),
    stay: short(cost('Accommodation and food'), 170),
    travel: short(cost('Travel reimbursement'), 170),
    who: short(pick(/and recommended for<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/), 160),
    lang: short(pick(/Working language\(s\):<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/), 60),
    org: short(pick(/Organiser:<\/span>\s*<br\/>\s*<div[^>]*>\s*<p>([\s\S]*?)(?:<span|<\/p>)/), 80)
  };
}

const addDays = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);

async function saltoWindow(from, to, type, found) {
  const html = await (await get(saltoUrl(from, to, type))).text();
  for (const x of parseSaltoList(html)) found.set(x.id, x);
  if (!html.includes('b_offset=10')) return; // everything fits on one page
  const span = daysBetween(from, to);
  if (span > 1) {
    const mid = addDays(from, Math.floor(span / 2) - 1);
    await Promise.all([saltoWindow(from, mid, type, found), saltoWindow(addDays(mid, 1), to, type, found)]);
  } else if (!type) {
    await Promise.all(SALTO_TYPES.map(t => saltoWindow(from, to, t, found)));
  }
}

const DETAILS = ['fee', 'cost', 'stay', 'travel', 'who', 'lang', 'org'];

// `known`: entries saved earlier, so only new pages are downloaded (at most `limit`).
export async function collectSalto(known = [], limit = Infinity) {
  const t = today(), found = new Map();
  const edges = [0, 3, 7, 14, 28, 60, 730].map(n => addDays(t, n));
  await Promise.all(edges.slice(1).map((to, i) => saltoWindow(i ? addDays(edges[i], 1) : t, to, 0, found)));
  const items = [...found.values()], saved = new Map(known.map(x => [x.id, x]));
  const fresh = items.filter(x => {
    const old = saved.get(x.id);
    if (old?.who === undefined) return true;
    for (const k of DETAILS) x[k] = old[k];
  }).slice(0, limit);
  let i = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (i < fresh.length) {
      const x = fresh[i++];
      try { Object.assign(x, parseSaltoDetails(await (await get(x.url)).text())); } catch { /* the card links to the page */ }
    }
  }));
  return items;
}

// ---------- Telegram public channels ----------
// `home`: the country the channel recruits for, used when a post names no countries.
export const CHANNELS = [
  { name: 'erasmusprojectscom', home: '' },
  { name: 'erasmusplusgreece', home: 'GR' },
  { name: 'erasmusplusbulgaria', home: 'BG' },
  { name: 'erasmuspluspoland', home: 'PL' },
  { name: 'logosngo', home: 'PL' },
  { name: 'erasmusplusukraine', home: 'UA' },
  { name: 'erasmusarmenia', home: 'AM' },
  { name: 'erasmusesp', home: 'ES' }
];

const TYPES = [
  ['Youth Exchange', /youth\s*exchange|intercambio juvenil|wymian|молодіжн\S* обмін|փոխանակ|ανταλλαγ\S* νέων|младежки обмен/i],
  ['Training Course', /training\s*course|training programme|curso de formaci|szkoleni|тренінг|դասընթաց|professional development|обучени|тренинг|εκπαίδευσ/i],
  ['Seminar', /seminar/i],
  ['Study Visit', /study visit/i],
  ['Volunteering', /\bESC\b|solidarity corps|volunteering (?:project|opportunit)|voluntariado/i]
];

// Is the line readable for our visitors (Latin letters)?
const latin = l => (l.match(/\p{Script=Latin}/gu) || []).length * 2 > (l.match(/\p{L}/gu) || []).length;
const stripLine = l => l.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]/gu, '').replace(/\s+/g, ' ').replace(/^[\s:–\-|•✔]+|[\s:–\-|]+$/g, '').trim();

export function parsePost(html, { channel, home, posted, link }) {
  const links = [...html.matchAll(/href="([^"]+)"/g)].map(m => decode(m[1])).filter(u => /^https?:/.test(u) && !/t\.me\/|www\.erasmus-projects\.com\/?$/.test(u));
  const lines = decode(html.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')).normalize('NFKC').split('\n').map(l => l.trim()).filter(Boolean);
  const all = lines.join('\n');
  const base = posted.slice(0, 10);
  const type = TYPES.find(([, re]) => re.test(all))?.[0];
  if (!type || !links.length) return null;

  const isDeadline = l => /deadline|apply (?:by|until)|plazo|fecha l[ií]mite|termin zg|дедлайн|վերջնաժամկետ|προθεσμία|краен срок/i.test(l);
  const dlLine = lines.find(isDeadline);
  const dateLine = lines.find(l => !isDeadline(l) && dateRange(l, base));
  if (!dateLine) return null;
  const [start, end] = dateRange(dateLine, base);

  const isCall = l => /participants? from|participating countries|países participantes|մասնակից երկրներ|країн|\bfrom\b.*\bto join\b/i.test(l);
  const placeLine = lines.find(l => /📍|location\s*:|where\?|miejsce\s*:/iu.test(l)) || lines.find(l => !isCall(l) && flagCodes(l).length === 1) || '';
  const place = stripLine(placeLine.replace(/.*📍/u, '').replace(/👥.*/u, '').replace(/^\P{L}*[\p{L} ]{2,14}[:?]/u, ''));
  const country = place.split(/[,|(]/).reverse().map(p => countryCode(stripLine(p))).find(Boolean) || flagCodes(placeLine)[0] || '';

  // A single flag on that line is usually the host country, so the channel's own country is used.
  const called = [...new Set(lines.filter(isCall).flatMap(flagCodes))];
  const from = called.length > 1 || !home ? called : [home];

  const titled = /project name\s*:\s*(.+)/i.exec(all)?.[1]
    || /[“"„«]([^”"“»\n]{3,110})[”"“»]/.exec(all)?.[1]
    || lines.find(l => l.startsWith('🌎'))
    || lines.find(l => !isCall(l) && l !== placeLine && l !== dateLine && !/^(?:erasmus\+?|training course|youth exchange)(?!\p{L}).{0,30}$|open call/iu.test(stripLine(l)) && stripLine(l).length > 5);
  const title = short(stripLine((titled || '').replace(/^\P{L}*(?:curso de formación|training course|youth exchange)\s*:\s*/iu, '')), 110);
  if (!country) return null;

  const line = re => lines.find(l => re.test(l)) || '';
  const stay = line(/accommodation|alojamiento/i), travel = line(/travel (?:costs?|expenses|reimb)|viaje reembolsado/i);
  const feeLine = line(/\bfee\b|free of charge|cuota|opłat|συμμετοχή\s*:|такса/iu);
  const age = lines.find(l => /\b\d\d\s*(?:\+|[-–]\s*\d\d)/.test(l) && /age|aged|years|edad|wiek|տարիք|open to|ετών|ηλικ|възраст|\b1[68]\+/iu.test(l) && !dateRange(l, base)) || '';
  const clip = (l, n = 170) => latin(l) ? short(noContacts(stripLine(l)), n) : '';
  const years = /\b(\d\d)\s*(?:\+|[-–]\s*(\d\d))/.exec(age);
  const where = place.split(',').map(p => p.trim()).filter(p => p && latin(p) && !countryCode(p)).join(', ');
  return {
    id: `t${link.split('/').slice(-2).join('-')}`, src: `Telegram @${channel}`, url: link,
    apply: links.find(u => /forms\.gle|docs\.google\.com\/forms|erasmus-projects\.com/i.test(u)) || links[0],
    type, title: title && latin(title) ? title : `${type} in ${countryName(country)}`, town: short(where, 70), country, start, end, days: daysBetween(start, end),
    deadline: dlLine ? oneDate(dlLine, base) || oneDate(lines[lines.indexOf(dlLine) + 1] || '', base) : '',
    from, fee: fee(feeLine), cost: clip(feeLine), stay: clip(stay), travel: travel === stay ? '' : clip(travel), posted: base,
    who: clip(age, 160) || (years ? `Age ${years[1]}${years[2] ? `–${years[2]}` : '+'}` : ''), text: ''
  };
}

export function parseChannel(html, { name, home }) {
  return html.split('tgme_widget_message_wrap').slice(1).map(m => {
    const body = /tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/.exec(m)?.[1];
    const post = /data-post="([^"]+)"/.exec(m)?.[1];
    const posted = /datetime="([^"]+)"/.exec(m)?.[1];
    return body && post && posted ? parsePost(body, { channel: name, home, posted, link: `https://t.me/${post}` }) : null;
  }).filter(Boolean);
}

export async function collectTelegram() {
  const all = await Promise.all(CHANNELS.map(async c => {
    try {
      const html = await (await get(`https://t.me/s/${c.name}`)).text();
      const first = Math.min(...[...html.matchAll(/data-post="[^"/]+\/(\d+)"/g)].map(m => +m[1]));
      const older = Number.isFinite(first) ? await (await get(`https://t.me/s/${c.name}?before=${first}`)).text() : '';
      return [...parseChannel(html, c).reverse(), ...parseChannel(older, c).reverse()];
    } catch { return []; }
  }));
  return all.flat();
}

// ---------- Youth Works Hub (an NGO that lists calls) ----------
// Only the public pages are read (the API is closed to robots), and only the facts are kept,
// with a link to their article. Calls copied from SALTO are skipped: we have the original.
const YWH = 'https://youthworkshub.org/';
const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
const HOSTS = 'austria belgium bulgaria croatia cyprus czechia estonia france germany greece hungary ireland italy latvia lithuania malta netherlands north-macedonia norway poland portugal romania serbia slovakia slovenia spain sweden turkiye'.split(' ');

// The pages carry their data as one JSON array in which numbers point to other entries.
export function ywhData(html) {
  const m = /id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  return m ? JSON.parse(m[1]) : [];
}

export function ywhList(data) {
  return data.filter(v => v && typeof v === 'object' && !Array.isArray(v) && 'excerpt' in v && 'deadline' in v)
    .map(v => Object.fromEntries(['id', 'slug', 'title', 'deadline', 'categorySlug', 'country', 'city', 'postDate'].map(k => [k, data[v[k]]])))
    .filter(p => p.categorySlug === 'erasmus-projects');
}

export function parseYwh(post, data) {
  const html = data.filter(v => typeof v === 'string' && v.length > 300 && /<(?:p|h2|table)/.test(v)).sort((a, b) => b.length - a.length)[0] || '';
  const links = [...html.matchAll(/href="(https?:[^"]+)"/g)].map(m => decode(m[1]));
  if (!html || links.some(u => u.includes('salto-youth.net/tools/european-training-calendar'))) return null;
  const lines = html.replace(/<(?:br|\/p|\/h\d|\/li|\/tr)[^>]*>/g, '\n').split('\n').map(text).filter(Boolean);
  const intro = lines.slice(0, 12).join(' \n ');
  const type = TYPES.find(([, re]) => re.test(post.title))?.[0] || TYPES.find(([, re]) => re.test(intro))?.[0];
  const dates = dateRange(intro, (post.postDate || today()).slice(0, 10));
  const country = countryCode(post.country);
  if (!type || !dates || !country) return null;
  const open = (lines.find(l => /^\P{L}*Countries\s*:/iu.test(l)) || '').replace(/^.*?:/, '');
  const from = [...new Set([...(/EU member states?/i.test(open) ? EU : []), ...open.split(/,|\band\b/).map(countryCode)])].filter(Boolean);
  const money = lines.flatMap(l => l.split(/(?<=[.!?])\s/)).filter(l => /participation fee|membership|free of charge/i.test(l) && !/mentioned|stated/i.test(l)).join(' ');
  const years = /aged?:?\s*(?:between\s*)?(\d\d)(?:\+|\s*(?:[-–]|and|to)\s*(\d\d))/i.exec(lines.join(' '));
  const town = post.city || new RegExp(`\\bin ((?:[\\p{Lu}][\\p{L}'’-]*,? ?|de |del |la ){1,5}), ${post.country}`, 'u').exec(intro)?.[1];
  return {
    id: `y${post.id}`, src: 'Youth Works Hub', url: YWH + post.slug, apply: links.find(u => /forms\.gle|docs\.google\.com\/forms|tally\.so|jotform|typeform/i.test(u)) || '',
    type, title: short(stripLine(post.title).replace(new RegExp(`^Erasmus\\+ (?:Youth Exchange|Training Course|Seminar|Study Visit)(?: in (?:the )?${post.country})?\\s*`), '') || post.title, 110),
    town: town ? town.replace(/,\s*$/, '').trim() : '', country, start: dates[0], end: dates[1], days: daysBetween(...dates),
    deadline: (post.deadline || '').slice(0, 10), from, posted: (post.postDate || '').slice(0, 10),
    fee: /membership|\d\s*€|€\s*\d/i.test(money) ? 'fee' : fee(money), cost: '', stay: '', travel: '',
    who: years ? `Age ${years[1]}${years[2] ? `–${years[2]}` : '+'}` : '', text: ''
  };
}

// `known`: entries saved at build time. They stay until they close; the live refresh only
// opens articles that are new (at most `limit`).
export async function collectYwh(known = [], limit = Infinity) {
  const pages = ['category/erasmus-projects', 'category/erasmus-projects?sort=deadline', ...(limit === Infinity ? HOSTS.map(h => `highlights/${h}`) : [])];
  const posts = new Map();
  const lists = [...pages];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (lists.length) {
      const page = lists.shift();
      try { for (const p of ywhList(ywhData(await (await get(YWH + page)).text()))) posts.set(p.id, p); } catch { /* next page */ }
    }
  }));
  const items = known.filter(x => x.src === 'Youth Works Hub'), have = new Set(items.map(x => x.id));
  const fresh = [...posts.values()].filter(p => !have.has(`y${p.id}`) && !(p.deadline && p.deadline.slice(0, 10) < today())).slice(0, limit);
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (fresh.length) {
      const p = fresh.shift();
      try { const x = parseYwh(p, ywhData(await (await get(YWH + p.slug)).text())); if (x) items.push(x); } catch { /* next article */ }
    }
  }));
  return items;
}

// ---------- European Youth Portal (European Solidarity Corps volunteering) ----------
const EYP_FIELDS = ['opid', 'title', 'town', 'country', 'date_flexibility', 'date_start', 'date_end', 'duration', 'date_application_end', 'has_no_deadline', 'volunteer_activity_type', 'volunteer_countries', 'participant_profile', 'boarding_arrangements', 'description', 'organisation_name', 'requires_cv', 'requires_motivation_statement', 'funding_programme'];

export function parseOpportunity(o) {
  const start = o.date_start.slice(0, 10), end = o.date_end.slice(0, 10);
  const flexible = o.date_flexibility === 'flexible'; // some weeks between start and end
  const open = (o.volunteer_countries || []).includes('all') ? o.funding_programme?.residence_countries || [] : o.volunteer_countries || [];
  return {
    id: `v${o.opid}`, src: 'European Youth Portal', url: `https://youth.europa.eu/solidarity/opportunity/${o.opid}_en`,
    type: o.volunteer_activity_type === 'teams' ? 'Team volunteering' : 'Volunteering', title: short(text(o.title), 130),
    town: text(o.town), country: countryCode(o.country), start, end, flexible,
    days: flexible && o.duration ? o.duration * 7 : daysBetween(start, end),
    deadline: o.has_no_deadline ? '' : (o.date_application_end || '').slice(0, 10),
    from: open.map(countryCode).filter(Boolean).sort(), fee: 0,
    text: short(noContacts(text(o.description)), 160), who: short(noContacts(text(o.participant_profile)), 170),
    stay: short(noContacts(text(o.boarding_arrangements)), 140), org: short(text(o.organisation_name), 70),
    needs: [o.requires_cv && 'CV', o.requires_motivation_statement && 'motivation letter'].filter(Boolean).join(' + ')
  };
}

export async function collectVolunteering() {
  const d = `${today()}T00:00:00`, f = (k, v) => `&filters[${k}]=${encodeURIComponent(v)}`;
  const url = 'https://youth.europa.eu/api/rest/eyp/v1/search_en?type=Opportunity&size=2000&from=0' +
    f('status', 'open') + f('date_end][operator', '>=') + f('date_end][value', d) + f('date_end][type', 'must') +
    f('date_application_end][operator', '>=') + f('date_application_end][value', d) + f('date_application_end][group', 'deadline') + f('date_application_end][type', 'must') +
    f('has_no_deadline][value', 'true') + f('has_no_deadline][type', 'must') + f('has_no_deadline][group', 'deadline') +
    EYP_FIELDS.map((x, i) => `&fields[${i}]=${x}`).join('');
  return (await (await get(url)).json()).hits.hits.map(h => parseOpportunity(h._source));
}

// ---------- putting it together ----------
// Only calls a person can join and travel to: no online events, nothing for organisations
// (partner search, project writing, staff and stakeholder meetings, mentors of volunteers).
const FOR_ORGS = /partnership[- ]building|stakeholder|seeking a \S+ partner|organi[sz]ational|organisations? (?:with|to send|involved)|(?:your|whole|youth) organi[sz]ations?\b|how you can organise volunteering|funding for volunteering projects|decision-maker/i;
export const forPeople = x => x.country !== 'online' &&
  !/partnership/i.test(x.type) && !(x.src === 'SALTO' && /conference|seminar/i.test(x.type) && !/young/i.test(x.who || '')) &&
  !FOR_ORGS.test(`${x.title} ${x.text}`) && !/\bKA ?\d/.test(x.title) && !/^volunteering mentors$/i.test(x.who || '');

const words = s => new Set(s.toLowerCase().match(/\p{L}{4,}/gu) || []);
const GENERIC = new Set(['erasmus', 'training', 'course', 'youth', 'exchange', 'project', 'participants', 'from', 'call', 'open', 'workers']);
// Same country and dates, and the titles share a real word: the same project posted twice.
export function sameProject(a, b) {
  if (a.country !== b.country || a.start !== b.start || a.end !== b.end) return false;
  const w = words(`${a.title} ${a.town}`);
  return [...words(`${b.title} ${b.town}`)].some(x => !GENERIC.has(x) && w.has(x));
}

// Official entries first, so they win over a channel's copy of the same project.
// Two channels recruiting for the same project: keep one card with both countries.
export function combine(lists, day = today()) {
  const out = [];
  for (const x of lists.flat()) {
    if (!isOpen(x, day) || !forPeople(x)) continue;
    const twin = out.find(y => sameProject(x, y));
    if (!twin) out.push({ ...x });
    else if (twin.src !== 'SALTO') twin.from = [...new Set([...twin.from, ...x.from])];
  }
  return out;
}

// The same country list repeats in hundreds of rows: store each list once.
export function pack(items) {
  const lists = [], index = {};
  const rows = items.map(x => {
    const key = x.from.join();
    if (!(key in index)) { index[key] = lists.length; lists.push(x.from); }
    return { ...x, from: index[key] };
  });
  return { lists, rows };
}

// SALTO gives no published date. A call that was not in the previous list is new since that list
// was made. Calls of the very first list get no date, because we do not know it.
export function markSeen(data, previous) {
  if (!previous?.updated || !previous.rows?.length) return data;
  const old = new Map(previous.rows.map(r => [r.id, r.seen || '']));
  for (const r of data.rows) {
    delete r.seen;
    const seen = old.has(r.id) ? old.get(r.id) : previous.updated.slice(0, 10);
    if (seen && !r.posted) r.seen = seen;
  }
  return data;
}

// `saved`: the file written at build time, with packed country lists.
export async function collect(kind, saved, limit) {
  const known = saved?.rows?.map(r => ({ ...r, from: saved.lists[r.from] || [] }));
  const jobs = kind === 'volunteering' ? [collectVolunteering] : [() => collectSalto(known, limit), () => collectYwh(known, limit), collectTelegram];
  const lists = (await Promise.allSettled(jobs.map(f => f()))).map(r => r.status === 'fulfilled' ? r.value : []);
  if (!lists[0].length) throw new Error('Official source unavailable');
  // Volunteering entries are never compared with each other: one title can be several real places.
  const items = kind === 'volunteering' ? lists[0].filter(x => isOpen(x, today())) : combine(lists);
  return { updated: new Date().toISOString(), ...pack(items) };
}
