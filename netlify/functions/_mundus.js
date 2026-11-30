// Reads the official Erasmus Mundus catalogue (EACEA, HTML) and the Erasmus+ project database (JSON).
import { text, decode, short, noContacts } from './_erasmus.js';
import { countryCode } from '../../src/lib/countries.js';
import { cleanUrl } from './_catalogue.js';

export function parseMundus(html) {
  return html.split('<article').slice(1).map(a => {
    const url = cleanUrl(decode(/ecl-content-block__title"><a\s+href="([^"]*)"/.exec(a)?.[1]));
    const title = text(/ecl-link__label">([\s\S]*?)<\/span>/.exec(a)?.[1] || /ecl-content-block__title">([\s\S]*?)<\/div>/.exec(a)?.[1]);
    const about = /ecl-content-block__description">([\s\S]*?)<\/div>/.exec(a)?.[1] || '';
    const project = /projects(?:\/search\/details|-details\/\d+)\/([\w-]+)/.exec(about)?.[1] || '';
    const name = text(about.split(/<br|<a /)[0]).replace(/\s*[-–]\s*Project overview.*$/i, '');
    return title && (url || project) ? { id: project || title, title, name, url, project } : null; // skips the RSS box
  }).filter(Boolean);
}

// Options of one filter of the catalogue: [{ value: 'FR', label: 'France' }]
export function parseFilter(html, name) {
  const at = html.indexOf(`name="${name}[]"`);
  if (at < 0) return [];
  const select = html.slice(at, html.indexOf('</select>', at));
  return [...select.matchAll(/<option[^>]*value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/g)].map(m => ({ value: m[1], label: text(m[2]) }));
}

// "UNIVERSITE DE LORRAINE" -> "Universite de Lorraine". Names that are not all in capitals stay as they are.
const SMALL = new Set('a al and da das de degli dei del della der des di do dos du e el et for i in la le na of och the u und v w y za'.split(' '));
export const orgName = s => {
  const name = text(s);
  if (name !== name.toUpperCase()) return name;
  return name.replace(/[\p{L}]+/gu, (w, i) => {
    const l = w.toLowerCase();
    if (i && SMALL.has(l)) return l;
    return w.length < 4 ? w : w[0] + l.slice(1);
  });
};

// Answer of the project database -> the details we show, or null when it has no such project.
// The database cuts its summary at 200 characters; `card` is the same project with the full text.
export function parseProject(json, card) {
  const p = json?.projectDocuments?.[0];
  if (!p) return null;
  const unis = (p.organisations || []).map(o => ({
    name: short(orgName(o.organisationName), 90), country: countryCode(o.organisationCountry), lead: o.organisationRole === 'coordinator'
  })).filter(o => o.name).sort((a, b) => b.lead - a.lead);
  return {
    about: short(noContacts(text(card?.project?.description || String(p.projectDescription || '').replace(/\s*\S*\.\.\.$/, '…'))), 320),
    unis, countries: [...new Set(unis.map(o => o.country))].filter(Boolean).sort(),
    call: p.projectCallYear ? Number(p.projectCallYear) : null,
    // dates are midnight in Brussels, written in UTC
    until: p.projectEndDate ? new Date(Date.parse(p.projectEndDate) + 12 * 3600e3).toISOString().slice(0, 10) : ''
  };
}
