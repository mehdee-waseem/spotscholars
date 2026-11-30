// Reads the HTML of the official Erasmus Mundus catalogue (EACEA).
import { text, decode } from './_erasmus.js';
import { cleanUrl } from './_catalogue.js';

export function parseMundus(html) {
  return html.split('<article').slice(1).map(a => {
    const url = cleanUrl(decode(/ecl-content-block__title"><a\s+href="([^"]*)"/.exec(a)?.[1]));
    const title = text(/ecl-link__label">([\s\S]*?)<\/span>/.exec(a)?.[1] || /ecl-content-block__title">([\s\S]*?)<\/div>/.exec(a)?.[1]);
    const about = /ecl-content-block__description">([\s\S]*?)<\/div>/.exec(a)?.[1] || '';
    const project = /projects\/search\/details\/([\w-]+)/.exec(about)?.[1] || '';
    const name = text(about.split(/<br|<a /)[0]).replace(/\s*[-–]\s*Project overview.*$/i, '');
    return title ? { id: project || title, title, name, url, project } : null;
  }).filter(Boolean);
}

// Options of one filter of the catalogue: [{ value: 'FR', label: 'France' }]
export function parseFilter(html, name) {
  const at = html.indexOf(`name="${name}[]"`);
  if (at < 0) return [];
  const select = html.slice(at, html.indexOf('</select>', at));
  return [...select.matchAll(/<option[^>]*value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/g)].map(m => ({ value: m[1], label: text(m[2]) }));
}
