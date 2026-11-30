// Saves a copy of the open Erasmus+ calls to public/ before every build (prebuild).
// The site shows this copy first, then the live list from /api/erasmus.
// If a source can't be reached, the existing file is kept and the build continues.
import { writeFile } from 'node:fs/promises';
import { collect, markSeen } from '../netlify/functions/_erasmus.js';

// The list online now tells which calls are new (short projects only).
const SITE = process.env.URL || 'https://spotscholars.netlify.app';
const online = await fetch(`${SITE}/erasmus-short.json`, { signal: AbortSignal.timeout(15000) }).then(r => r.json()).catch(() => null);

for (const kind of ['short', 'volunteering']) {
  try {
    const data = await collect(kind);
    if (kind === 'short') markSeen(data, online);
    await writeFile(new URL(`../public/erasmus-${kind}.json`, import.meta.url), JSON.stringify(data));
    console.log(`Erasmus+ ${kind}: saved ${data.rows.length} open calls.`);
  } catch (e) {
    console.warn(`Erasmus+ ${kind} sync skipped (${e.message}). Keeping the existing file.`);
  }
}
