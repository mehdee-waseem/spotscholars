// GET /api/catalogue — the list of English-taught programmes on Campus France right now.
// The Programs page merges it with the copy saved at build time (public/catalogue.json),
// so programmes removed by Campus France disappear and new ones show up without a deploy.
import { toRows } from './_catalogue.js';

const API = 'https://tie-api.campusfrance.org/sgetprograms/1';

export default async () => {
  try {
    const res = await fetch(API, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(String(res.status));
    const list = (await res.json()).programs;
    const { insts, rows } = toRows(list);
    return new Response(JSON.stringify({ source: 'Campus France (live)', updated: new Date().toISOString().slice(0, 10), complete: true, count: rows.length, insts, rows }), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=43200' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Catalogue unavailable', detail: e.message }), { status: 502, headers: { 'Content-Type': 'application/json' } });
  }
};
