// Erasmus+ calls come from pages written by many people: reading them must be careful,
// because a wrong date, fee or country would mislead a student.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { collect, combine, dateRange, fee, forPeople, markSeen, oneDate, pack, parseOpportunity, parsePost, parseSaltoDetails, parseSaltoList, parseYwh, saltoCountries, ywhData, ywhList } from '../netlify/functions/_erasmus.js';
import { orgName, parseFilter, parseMundus, parseProject } from '../netlify/functions/_mundus.js';
import handler from '../netlify/functions/erasmus.js';
import rebuild from '../netlify/functions/rebuild.js';
import refresh from '../netlify/functions/refresh.js';
import { feeLabel, filterCalls, isNew, isOpen, unpack } from '../src/lib/erasmus.js';
import { ERASMUS_ORGS } from '../src/lib/erasmusOrgs.js';
import { countryCode, countryName, flagCodes } from '../src/lib/countries.js';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('new calls', () => {
  const previous = { updated: '2026-11-30T12:00:00Z', rows: [{ id: 's1' }, { id: 's2', seen: '2026-11-25' }] };
  const mark = rows => markSeen({ rows }, previous).rows;

  it('dates a call by the list it was missing from, once and for all', () => {
    expect(mark([{ id: 's1' }, { id: 's2' }, { id: 's3' }])).toEqual([{ id: 's1' }, { id: 's2', seen: '2026-11-25' }, { id: 's3', seen: '2026-11-30' }]);
  });

  it('keeps the real published date', () => {
    expect(mark([{ id: 'y9', posted: '2026-11-19' }])).toEqual([{ id: 'y9', posted: '2026-11-19' }]);
  });

  it('marks nothing when there is no previous list', () => {
    for (const p of [null, { rows: [] }]) expect(markSeen({ rows: [{ id: 's1' }] }, p).rows).toEqual([{ id: 's1' }]);
  });

  it('sorts the newest first, then by deadline', () => {
    const x = (id, over) => ({ id, text2: '', from: [], start: '2027-01-01', deadline: '2026-12-10', ...over });
    const items = [x('old'), x('seen', { seen: '2026-11-28' }), x('soon', { deadline: '2026-12-01' }), x('posted', { posted: '2026-11-29' })];
    expect(filterCalls(items, { sort: 'new' }).map(i => i.id)).toEqual(['posted', 'seen', 'soon', 'old']);
  });

  it('shows the New sign for 10 days', () => {
    expect(isNew({ posted: '2026-11-20' }, '2026-11-30')).toBe(true);
    expect(isNew({ posted: '2026-11-19' }, '2026-11-30')).toBe(false);
    expect(isNew({ seen: '2026-11-30' }, '2026-11-30')).toBe(true);
    expect(isNew({}, '2026-11-30')).toBe(false);
  });
});

describe('footer links', () => {
  const links = ERASMUS_ORGS.flatMap(g => g.links);
  it('are https, named and listed once', () => {
    for (const [label, url] of links) {
      expect(label.length).toBeGreaterThan(1);
      expect(new URL(url).protocol).toBe('https:');
    }
    expect(new Set(links.map(l => l[1])).size).toBe(links.length);
    expect(new Set(links.map(l => l[0])).size).toBe(links.length);
  });
});

describe('scheduled functions', () => {
  it('rebuild calls the hook, and does nothing without it', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NETLIFY_BUILD_HOOK', '');
    await rebuild();
    expect(fetch).not.toHaveBeenCalled();
    vi.stubEnv('NETLIFY_BUILD_HOOK', 'https://hook.test/x');
    await rebuild();
    expect(fetch).toHaveBeenCalledWith('https://hook.test/x', { method: 'POST' });
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    await expect(rebuild()).rejects.toThrow('500');
  });

  it('refresh opens both lists', async () => {
    const fetch = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.stubEnv('URL', 'https://site.test');
    await refresh();
    expect(fetch.mock.calls.map(c => c[0])).toEqual(['https://site.test/api/erasmus?kind=short', 'https://site.test/api/erasmus?kind=volunteering']);
  });
});

describe('dates', () => {
  it.each([
    ['20-28 January 2027', '2027-01-20', '2027-01-28'],
    ['15 December 2026 - 15 January 2027', '2026-12-15', '2027-01-15'],
    ['29 October - 4 November 2026', '2026-10-29', '2026-11-04'],
    ['27 December – 3 January 2027', '2026-12-27', '2027-01-03'],
    ['January 17-22, 2027', '2027-01-17', '2027-01-22'],
    ['Հունվարի 27-Փետրվարի 3, 2027', '2027-01-27', '2027-02-03'],
    ['10-18 octubre 2026 (10 y 18 son días de viaje)', '2026-10-10', '2026-10-18'],
    ['25 Ιανουαρίου – 2 Φεβρουαρίου 2027', '2027-01-25', '2027-02-02'],
    ['13 - 19 декември 2026', '2026-12-13', '2026-12-19'],
    ['08-17.12.2026 г.', '2026-12-08', '2026-12-17']
  ])('reads "%s"', (text, start, end) => expect(dateRange(text, '2026-09-01')).toEqual([start, end]));

  it('does not take ages for dates', () => {
    expect(dateRange('Age: 18-30 years old')).toBeNull();
    expect(dateRange('Open to Youth workers 18-30 years old')).toBeNull();
  });

  it('reads one date and guesses a missing year from the post date', () => {
    expect(oneDate('Deadline: 30.11.2026')).toBe('2026-11-30');
    expect(oneDate('Deadline: 4 January', '2026-11-20')).toBe('2027-01-04');
    expect(oneDate('As Soon As Possible')).toBe('');
  });
});

describe('fees', () => {
  it.each([
    ['There is no participation fee.', 0], ['NO', 0], ['No fees involved', 0], ['Free of charge.', 0], ['0 EUR', 0],
    ['THIS PROJECT DOES NOT HAVE A PARTICIPATION FEE.', 0], ['We do not expect any participation fee.', 0], ['There is no participation fee (0 EUR).', 0],
    ['70€', 70], ['A participation fee of €80 per participant is requested.', 80], ['There is a participation fee of 25 Euro.', 25],
    ['The participation fee varies from country to country.', 'fee'], ['A tiered participation fee structure may be introduced', 'fee'],
    ['No participation fee for members. Others pay 40 €', 'fee'],
    ['', ''], ['-', ''], ['n/a', ''], [undefined, '']
  ])('"%s" -> %s', (text, expected) => expect(fee(text)).toBe(expected));

  it('is never shown as free when it is not stated', () => {
    expect(feeLabel({ src: 'SALTO', fee: '' })).toBe('Fee not stated – ask');
    expect(feeLabel({ src: 'SALTO', fee: 40 })).toBe('Fee: €40');
    expect(feeLabel({ src: 'European Youth Portal', fee: 0 })).toBe('Free + pocket money');
  });
});

describe('countries', () => {
  it('understands the spellings and codes of every source', () => {
    expect(['Belgium - FR', 'Republic of North Macedonia', 'Slovak Republic', 'Türkiye', 'EL', 'Niemcy', 'BURKINA FASO'].map(countryCode)).toEqual(['BE', 'MK', 'SK', 'TR', 'GR', 'DE', 'BF']);
    expect(countryCode('Somewhere')).toBe('');
    expect(flagCodes('Open to 🇫🇷 France 🇵🇰 Pakistan')).toEqual(['FR', 'PK']);
    expect(countryName('online')).toBe('Online');
  });
});

describe('SALTO calendar', () => {
  const card = (place, type = 'Training Course') => `<li class="result-container"><span class="h3 tool-item-category">${type}</span>
    <a href="https://www.salto-youth.net/tools/european-training-calendar/training/art-lab.15529/" class="link fakelink">Art &amp; Lab</a>
    <p class="h5">20-28 January 2027</p><p class="microcopy mrgn-btm-17">${place}</p><p class="mrgn-btm-22 h5">Write to ana@mail.org or +34 600 123 456 today.</p>
    <p class="h3 mrgn-btm-2"> 2 December 2026</p><p class="tightened-bodycopy">PAKISTAN, Erasmus+ Youth Programme countries <img title="France, Belgium - DE, Belgium - FR"/></p></div></li>`;

  it('reads a card, without personal contacts', () => {
    const [x] = parseSaltoList(card('Urnieta, Spain'));
    expect(x).toMatchObject({ id: 's15529', title: 'Art & Lab', town: 'Urnieta', country: 'ES', start: '2027-01-20', end: '2027-01-28', days: 9, deadline: '2026-12-02', from: ['PK', 'FR', 'BE'] });
    expect(x.text).not.toMatch(/@|600/);
  });

  it('recognises online activities', () => {
    expect(parseSaltoList(card('Online – Zoom, Spain'))[0].country).toBe('online');
    expect(parseSaltoList(card('Vienna, Austria', 'E-learning'))[0].country).toBe('online');
  });

  it('reads cost and requirements', () => {
    const d = parseSaltoDetails('<h4 class="a">Participation fee</h4> <div class="wysiwyg x"><p>50 €</p></div><h4>Accommodation and food</h4><div class="wysiwyg"><p>Covered</p></div><p>and recommended for</p> <p class="t">Youth workers</p><p>Working language(s):</p> <p>English</p>');
    expect(d).toMatchObject({ fee: 50, cost: '50 €', stay: 'Covered', travel: '', who: 'Youth workers', lang: 'English' });
  });

  it('ignores anything that is not a card', () => {
    expect(parseSaltoList('<html>maintenance</html>')).toEqual([]);
    expect(saltoCountries('all countries')).toEqual([]);
  });
});

describe('Telegram posts', () => {
  const read = (text, home = 'PL') => parsePost(text.replace(/\n/g, '<br/>'), { channel: 'c', home, posted: '2026-11-19T10:00:00+00:00', link: 'https://t.me/c/5' });
  const form = '<a href="https://forms.gle/abc">form</a>';

  it('reads a call with several countries', () => {
    expect(read(`Open call for participants from 🇧🇪 Belgium 🇫🇷 France\nProject Name: Paradise Sol\nProject Type: Training Course\n7-13 December 2026\nHerten, 🇩🇪 Germany\nDeadline for applications: 1 December 2026\n${form}`, ''))
      .toMatchObject({ type: 'Training Course', title: 'Paradise Sol', town: 'Herten', country: 'DE', start: '2026-12-07', days: 7, deadline: '2026-12-01', from: ['BE', 'FR'], apply: 'https://forms.gle/abc', url: 'https://t.me/c/5' });
  });

  it('does not take the host country for the eligible country', () => {
    const x = read(`We are looking for young people from Poland to join the Youth Exchange “Arts” in Ireland 🇮🇪\n📅 When? 15 - 24 February 2027\n📍 Where? Navan, Ireland 🇮🇪\n• Aged 18-30\n✔ Participation fee: 40 €\n${form}`);
    expect(x).toMatchObject({ title: 'Arts', country: 'IE', from: ['PL'], fee: 40, who: 'Aged 18-30' });
  });

  it('gives a readable title when the post is not in Latin letters', () => {
    const x = read(`Младежки обмен на тема умения\n🗓️ Кога: 08-17.12.2026 г.\n📍 Къде: Златибор, Сърбия 🇷🇸\n👥 Възраст 18-25г.\n${form}`, 'BG');
    expect(x).toMatchObject({ title: 'Youth Exchange in Serbia', country: 'RS', who: 'Age 18–25', from: ['BG'] });
  });

  it('skips posts that are not a call', () => {
    expect(read('Movie night!\n26.11.2026 19:00')).toBeNull();
    expect(read('Youth Exchange photos\n📍 Berlin, Germany\n1-7 October 2026')).toBeNull(); // no link to apply
    expect(read(`Training course soon\n${form}`)).toBeNull(); // no dates
  });
});

describe('Youth Works Hub', () => {
  const post = { id: 9, slug: '9', title: '🇪🇸 Erasmus+ Youth Exchange in Spain 🚦 Safe Speeds in Madrid', deadline: '2026-12-04T00:00:00', categorySlug: 'erasmus-projects', country: 'Spain', city: '', postDate: '2026-11-20T10:00:00' };
  const read = body => parseYwh(post, [1, `<p>An <strong>Erasmus+ Youth Exchange</strong> in <strong>Madrid, Spain</strong>, from <strong>17 to 24 January 2027</strong>. For people aged 18-30.</p>${body}${'<p>More text about the project.</p>'.repeat(10)}`]);

  it('keeps the facts and links to the article', () => {
    expect(read('<p>🌍 Countries: Italy, France</p><p>Apply: <a href="https://forms.gle/x">form</a></p>')).toMatchObject({
      url: 'https://youthworkshub.org/9', apply: 'https://forms.gle/x', title: 'Safe Speeds in Madrid', type: 'Youth Exchange', town: 'Madrid', country: 'ES',
      start: '2027-01-17', end: '2027-01-24', deadline: '2026-12-04', from: ['IT', 'FR'], who: 'Age 18–30', fee: '', text: ''
    });
  });

  it('reads "EU Member States" as the 27 countries', () => {
    expect(read('<p>🌍 Countries: EU Member States and neighbouring countries</p>').from).toHaveLength(27);
  });

  it('is careful with fees', () => {
    expect(read('<p>No participation fee is mentioned in the call.</p>').fee).toBe('');
    expect(read('<p>Participation is free of charge.</p>').fee).toBe(0);
    expect(read('<p>Participation is free of charge! A €40 membership is requested.</p>').fee).toBe('fee');
  });

  it('skips copies of SALTO calls and pages without dates', () => {
    expect(read('<a href="https://www.salto-youth.net/tools/european-training-calendar/training/x.1/">SALTO</a>')).toBeNull();
    expect(parseYwh(post, ['<p>Soon.</p>'.repeat(40)])).toBeNull();
  });

  it('reads the data inside a page, Erasmus+ only', () => {
    const data = [{ id: 1, slug: 2, title: 3, deadline: 4, categorySlug: 5, country: 3, city: 3, postDate: 3, excerpt: 3 }, 9, '9', 'x', null, 'erasmus-projects'];
    const html = d => `<script type="application/json" id="__NUXT_DATA__">${JSON.stringify(d)}</script>`;
    expect(ywhList(ywhData(html(data)))).toMatchObject([{ id: 9, slug: '9' }]);
    expect(ywhList(ywhData(html([...data.slice(0, 5), 'jobs'])))).toEqual([]);
    expect(ywhData('<html></html>')).toEqual([]);
  });
});

describe('only calls for people', () => {
  const x = over => ({ src: 'SALTO', type: 'Training Course', title: 'Circus and theatre', text: 'A KA153 training for young people', who: 'Youth workers', country: 'SI', ...over });
  it('keeps youth exchanges and training courses', () => {
    expect(forPeople(x())).toBe(true);
    expect(forPeople(x({ src: 'Youth Works Hub', type: 'Seminar', who: '' }))).toBe(true);
  });
  it.each([
    ['online events', { country: 'online' }],
    ['partner search', { type: 'Partnership-building Activity' }],
    ['project writing', { title: 'Developing KA153 projects' }],
    ['staff meetings', { type: 'Conference – Symposium - Forum' }],
    ['calls for organisations', { text: 'We seek 15 organisations with 4 years of experience' }],
    ['mentors of volunteers', { who: 'Volunteering mentors' }]
  ])('drops %s', (_, over) => expect(forPeople(x(over))).toBe(false));
});

describe('European Youth Portal', () => {
  const o = { opid: 7, title: 'Help &amp; learn', town: 'Adana', country: 'EL', date_flexibility: 'flexible', date_start: '2026-10-01T12:00:00', date_end: '2027-06-01T12:00:00', duration: 8, has_no_deadline: true, date_application_end: '2026-01-01', volunteer_activity_type: 'teams', volunteer_countries: ['all'], funding_programme: { residence_countries: ['FR', 'EL'] }, requires_cv: true, requires_motivation_statement: true };

  it('reads an opportunity', () => {
    expect(parseOpportunity(o)).toMatchObject({ id: 'v7', url: 'https://youth.europa.eu/solidarity/opportunity/7_en', type: 'Team volunteering', title: 'Help & learn', country: 'GR', days: 56, deadline: '', from: ['FR', 'GR'], needs: 'CV + motivation letter' });
    expect(parseOpportunity({ ...o, volunteer_countries: ['IT'] }).from).toEqual(['IT']);
  });

  it('keeps a place open until the project ends', () => {
    const x = parseOpportunity(o);
    expect(isOpen(x, '2027-03-01')).toBe(true);
    expect(isOpen(x, '2027-06-02')).toBe(false);
  });
});

const call = (over = {}) => ({ id: 'a', src: 'SALTO', type: 'Training Course', title: 'Green Steps', town: 'Porto', country: 'PT', start: '2027-01-10', end: '2027-01-17', days: 8, deadline: '2026-12-10', from: ['FR', 'PL'], fee: 0, text: '', ...over });

describe('one list from all sources', () => {
  it('drops closed calls and keeps the official copy of a project posted twice', () => {
    const out = combine([[call()], [call({ id: 'b', src: 'Telegram @c', title: 'GREEN STEPS – call', from: ['PL'] }), call({ id: 'c', title: 'Old', deadline: '2026-11-01' })]], '2026-11-30');
    expect(out.map(x => x.id)).toEqual(['a']);
    expect(out[0].from).toEqual(['FR', 'PL']);
  });

  it('joins the countries of two channels, but keeps different projects apart', () => {
    const t = over => call({ src: 'Telegram @c', deadline: '', ...over });
    const out = combine([[t({ id: 'a', from: ['GR'] }), t({ id: 'b', from: ['BG'] }), t({ id: 'c', title: 'Blue Waves', town: 'Lisbon' })]], '2026-11-30');
    expect(out.map(x => [x.id, x.from])).toEqual([['a', ['GR', 'BG']], ['c', ['FR', 'PL']]]);
  });

  it('packs and unpacks country lists', () => {
    const packed = pack([call(), call({ id: 'b' })]);
    expect(packed.lists).toHaveLength(1);
    expect(unpack(packed, '2026-11-30').map(x => x.from)).toEqual([['FR', 'PL'], ['FR', 'PL']]);
    expect(unpack(packed, '2026-12-11')).toEqual([]);
    expect(unpack(null, '2026-11-30')).toEqual([]);
  });
});

describe('filters', () => {
  const items = unpack(pack([
    call(), call({ id: 'b', country: 'DE', fee: 40, days: 30, deadline: '2026-12-01', start: '2027-02-01', from: ['PK'] }),
    call({ id: 'c', country: 'online', fee: '', days: 300, deadline: '', start: '2026-12-20', type: 'Seminar', title: 'Democracy' })
  ]), '2026-11-30');
  const ids = f => filterCalls(items, f).map(x => x.id);

  it('filters by country, eligibility, type, length, cost and words', () => {
    expect(ids({ from: 'PK' })).toEqual(['b']);
    expect(ids({ to: 'online' })).toEqual(['c']);
    expect(ids({ type: 'Seminar' })).toEqual(['c']);
    expect(ids({ length: 'week' })).toEqual(['a']);
    expect(ids({ length: 'weeks' })).toEqual(['b']);
    expect(ids({ cost: 'free' })).toEqual(['a']);
    expect(ids({ cost: 'fee' })).toEqual(['b']);
    expect(ids({ cost: 'unknown' })).toEqual(['c']);
    expect(ids({ q: 'portugal green' })).toEqual(['a']);
  });

  it('sorts by deadline (none last) or by start date', () => {
    expect(ids({})).toEqual(['b', 'a', 'c']);
    expect(ids({ sort: 'start' })).toEqual(['c', 'a', 'b']);
  });
});

describe('/api/erasmus', () => {
  it('answers 502 when the official source is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })));
    const res = await handler(new Request('https://x.test/api/erasmus?kind=volunteering'));
    expect(res.status).toBe(502);
    await expect(collect('short')).rejects.toThrow('Official source unavailable');
  });

  it('keeps saved Youth Works Hub calls when the live list is refreshed', async () => {
    const soon = { start: '2030-01-01', end: '2030-01-08', deadline: '2029-12-01' };
    const saved = { ...pack([call({ ...soon, id: 'y1', src: 'Youth Works Hub', title: 'Saved call', from: ['IT'] })]) };
    const card = `<li class="result-container"><span class="h3 tool-item-category">Training Course</span><a href="https://www.salto-youth.net/tools/european-training-calendar/training/a.1/" class="link fakelink">New</a><p class="h5">1-8 March 2030</p><p class="microcopy mrgn-btm-17">Porto, Portugal</p><p class="h3 mrgn-btm-2">1 January 2030</p></li>`;
    vi.stubGlobal('fetch', vi.fn(async url => String(url).includes('erasmus-short.json') ? Response.json(saved) : String(url).includes('salto') ? new Response(card) : new Response('', { status: 503 })));
    const res = await handler(new Request('https://x.test/api/erasmus?kind=short'));
    const data = await res.json();
    expect(data.rows.map(r => [r.id, data.lists[r.from]])).toEqual([['s1', []], ['y1', ['IT']]]);
  });

  it('returns volunteering places and lets the CDN keep them', async () => {
    const hit = { opid: 7, title: 'Help', town: 'Rome', country: 'IT', date_start: '2030-01-01T12:00:00', date_end: '2030-02-01T12:00:00', has_no_deadline: true, volunteer_countries: ['FR'] };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ hits: { hits: [{ _source: hit }] } })));
    const res = await handler(new Request('https://x.test/api/erasmus?kind=volunteering'));
    expect(res.headers.get('Netlify-CDN-Cache-Control')).toContain('stale-while-revalidate');
    expect((await res.json()).rows).toHaveLength(1);
  });
});

describe('Erasmus Mundus catalogue', () => {
  it('reads programmes and filter values', () => {
    const html = '<article class="ecl-card"><div class="ecl-content-block__title"><a\n  href="https://www.quanteem.eu/" class="x"><span class="ecl-link__label">Quantum &amp; Tech</span></a></div><div class="ecl-content-block__description"><p>QuanTEEM plus - Project overview<br /><a href="https://erasmus-plus.ec.europa.eu/projects/search/details/101325739">x</a></p></div></article>';
    expect(parseMundus(html)).toEqual([{ id: '101325739', title: 'Quantum & Tech', name: 'QuanTEEM plus', url: 'https://www.quanteem.eu/', project: '101325739' }]);
    expect(parseMundus('')).toEqual([]);
    expect(parseMundus('<article class="ecl-card"><div class="ecl-content-block__title"><a href="https://www.mamaself.eu/" class="x"><span class="ecl-link__label">Materials</span></a></div></article>')).toMatchObject([{ id: 'Materials', url: 'https://www.mamaself.eu/', project: '' }]);
    expect(parseMundus('<article><div class="ecl-content-block__title">RSS</div></article>')).toEqual([]);
    expect(parseFilter('<select name="c[]" x><option value="FR">France</option><option value="">All</option></select>', 'c')).toEqual([{ value: 'FR', label: 'France' }]);
    expect(parseFilter('', 'c')).toEqual([]);
    expect(parseMundus('<article><div class="ecl-content-block__title"><a href="https://x.eu/"><span class="ecl-link__label">X</span></a></div><div class="ecl-content-block__description"><a href="https://ec.europa.eu/info/projects-details/43353764/101082454/ERASMUS2027">x</a></div></article>')[0].project).toBe('101082454');
  });

  it('reads the details of a programme', () => {
    const json = { projectDocuments: [{ projectCallYear: '2026', projectEndDate: '2032-11-29T23:00:00.000+0000', projectDescription: 'A <b>joint</b> Master. Write to me@x.eu', organisations: [
      { organisationName: 'KTH', organisationRole: 'partner', organisationCountry: 'EL' },
      { organisationName: 'UNIVERSITE DE LORRAINE', organisationRole: 'coordinator', organisationCountry: 'FR' }
    ] }] };
    expect(parseProject(json)).toEqual({
      about: 'A joint Master. Write to', unis: [{ name: 'Universite de Lorraine', country: 'FR', lead: true }, { name: 'KTH', country: 'GR', lead: false }],
      countries: ['FR', 'GR'], call: 2026, until: '2032-11-30'
    });
    expect(parseProject(json, { project: { description: 'The full text.' } }).about).toBe('The full text.');
    json.projectDocuments[0].projectDescription = 'The climate imp...';
    expect(parseProject(json).about).toBe('The climate…');
    expect(parseProject({ total: 0 })).toBeNull();
  });

  it('only changes names that are all in capitals', () => {
    expect(orgName('Aalto University')).toBe('Aalto University');
    expect(orgName('UNIVERSITA DEGLI STUDI DI MILANO')).toBe('Universita degli Studi di Milano');
  });
});
