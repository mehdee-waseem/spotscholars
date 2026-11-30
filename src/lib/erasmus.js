// Erasmus+ calls: rules shared by the page and the functions.
import { countryName } from './countries.js';

// Length of the activity. Filter values stay in the URL, so keep the ids.
export const LENGTHS = [
  { id: 'week', label: 'Up to 10 days', test: d => d <= 10 },
  { id: 'weeks', label: '11 days – 2 months', test: d => d > 10 && d <= 62 },
  { id: 'half', label: '2 – 6 months', test: d => d > 62 && d <= 186 },
  { id: 'year', label: 'More than 6 months', test: d => d > 186 }
];

export const COSTS = [
  { id: 'free', label: 'Free to join', test: f => f === 0 },
  { id: 'fee', label: 'Has a fee', test: f => f === 'fee' || f > 0 },
  { id: 'unknown', label: 'Fee not stated', test: f => f === '' }
];

// Volunteering places stay open on the Youth Portal until the project ends.
export const isOpen = (x, day) => x.deadline ? x.deadline >= day : (x.src === 'European Youth Portal' ? x.end : x.start) >= day;

// Published, or first seen by us, in the last 10 days.
const added = x => x.posted || x.seen || '';
export const isNew = (x, day) => added(x) >= new Date(Date.parse(day) - 10 * 864e5).toISOString().slice(0, 10);

export function unpack(data, day) {
  return (data?.rows || []).map(r => ({
    ...r,
    fee: r.fee ?? '',
    from: data.lists[r.from] || [],
    text2: [r.title, r.town, countryName(r.country || 'online'), r.type, r.text, r.who, r.org, r.lang].join(' ').toLowerCase()
  })).filter(r => isOpen(r, day));
}

export function filterCalls(items, f) {
  const words = (f.q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const length = LENGTHS.find(l => l.id === f.length), cost = COSTS.find(c => c.id === f.cost);
  return items.filter(x =>
    words.every(w => x.text2.includes(w)) &&
    (!f.from || x.from.includes(f.from)) &&
    (!f.to || x.country === f.to) &&
    (!f.type || x.type === f.type) &&
    (!length || length.test(x.days)) &&
    (!cost || cost.test(x.fee))
  ).sort((a, b) => f.sort === 'start'
    ? a.start.localeCompare(b.start)
    : (f.sort === 'new' && added(b).localeCompare(added(a))) || (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.start.localeCompare(b.start));
}

export const feeLabel = x => x.src === 'European Youth Portal' ? 'Free + pocket money'
  : x.fee === 0 ? 'No participation fee'
  : x.fee === 'fee' ? 'Fee depends – read the call'
  : x.fee ? `Fee: €${x.fee}` : 'Fee not stated – ask';

const fmt = (d, options) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', options);
export const showDate = d => fmt(d, { day: 'numeric', month: 'short', year: 'numeric' });
export const showLength = d => d === 1 ? '1 day' : d <= 21 ? `${d} days` : d <= 62 ? `about ${Math.round(d / 7)} weeks` : `about ${Math.round(d / 30.4)} months`;

// Where new calls are announced. We link to these; only the ones marked "read" feed our list.
export const MORE = [
  {
    title: 'Official websites',
    links: [
      ['Erasmus+ opportunities for individuals', 'https://erasmus-plus.ec.europa.eu/opportunities/individuals'],
      ['SALTO European Training Calendar', 'https://www.salto-youth.net/tools/european-training-calendar/', true],
      ['European Solidarity Corps (Youth Portal)', 'https://youth.europa.eu/solidarity_en', true],
      ['Eurodesk opportunity finder', 'https://programmes.eurodesk.eu/'],
      ['Erasmus+ agency in France', 'https://agence.erasmusplus.fr/'],
      ['European Solidarity Corps in France', 'https://www.corpseuropeensolidarite.fr/']
    ]
  },
  {
    title: 'Websites that collect calls',
    links: [
      ['erasmus-projects.com', 'https://erasmus-projects.com/'],
      ['erasmusprojects.org', 'https://www.erasmusprojects.org/'],
      ['erasmuser.com', 'https://erasmuser.com/'],
      ['finderasmus.eu', 'https://finderasmus.eu/'],
      ['youthworkshub.org', 'https://youthworkshub.org/', true],
      ['europingram.com', 'https://europingram.com/']
    ]
  },
  {
    title: 'Telegram channels',
    links: [
      ['Erasmus+ Projects (98,000+ members)', 'https://t.me/erasmusplusprojects'],
      ['Europingram', 'https://t.me/erasmusday'],
      ['erasmus-projects.com', 'https://t.me/erasmusprojectscom', true],
      ['Erasmus Plus Greece', 'https://t.me/erasmusplusgreece', true],
      ['Erasmus+ Spain', 'https://t.me/erasmusesp', true],
      ['Erasmus+ Poland', 'https://t.me/erasmuspluspoland', true],
      ['Logos (Poland)', 'https://t.me/logosngo', true],
      ['Erasmus Plus Bulgaria', 'https://t.me/erasmusplusbulgaria', true],
      ['Erasmus+ Ukraine', 'https://t.me/erasmusplusukraine', true],
      ['Erasmus+ Armenia', 'https://t.me/erasmusarmenia', true]
    ]
  },
  {
    title: 'Instagram and WhatsApp, by country',
    links: [
      ['All links (Linktree)', 'https://linktr.ee/erasmusplusprojects'],
      ['Instagram: Erasmus+ Projects', 'https://www.instagram.com/erasmus_plus_projects/'],
      ['Instagram: Youth Exchanges', 'https://www.instagram.com/youthexchanges/'],
      ['Instagram: France', 'https://www.instagram.com/erasmus.plus.france'],
      ['WhatsApp: France', 'https://whatsapp.com/channel/0029VakXWVtHrDZei0HGOj1a'],
      ['WhatsApp: Italy', 'https://whatsapp.com/channel/0029VakyuZrEawdh0XvgP12Y'],
      ['WhatsApp: Germany', 'https://whatsapp.com/channel/0029VafjQ1f0bIdfUSALKX3P'],
      ['WhatsApp: Spain', 'https://whatsapp.com/channel/0029VagEh7H6GcGHsX9kVU1u'],
      ['WhatsApp: Benelux', 'https://whatsapp.com/channel/0029ValPnMq8KMqg8LOGLp3B'],
      ['WhatsApp: Nordic countries', 'https://whatsapp.com/channel/0029VamWJK0LCoX9e7OkYl2w'],
      ['WhatsApp: Türkiye', 'https://whatsapp.com/channel/0029VanmqoKGOj9q42tVcr43']
    ]
  }
];
