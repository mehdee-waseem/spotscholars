// GET /api/erasmus?kind=short|volunteering — open Erasmus+ calls right now.
// Netlify keeps the answer for 6 hours, then refreshes it in the background, so new calls
// appear on the site without a deploy and the sources get only a few visits a day.
import { collect, markSeen } from './_erasmus.js';

export default async req => {
  const url = new URL(req.url);
  const kind = url.searchParams.get('kind') === 'volunteering' ? 'volunteering' : 'short';
  try {
    // Details (cost, requirements) saved at build time are reused; only new calls are downloaded.
    const saved = kind === 'short' ? await fetch(new URL('/erasmus-short.json', url)).then(r => r.json()).catch(() => null) : null;
    const data = markSeen(await collect(kind, saved, 15), saved);
    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=900',
        'Netlify-CDN-Cache-Control': 'public, durable, max-age=21600, stale-while-revalidate=172800'
      }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Calls unavailable', detail: e.message }), { status: 502, headers: { 'Content-Type': 'application/json' } });
  }
};
