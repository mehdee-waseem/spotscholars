// Runs by itself every Monday at 4:00 (UTC): rebuilds the site, so the saved lists (Campus France,
// Erasmus Mundus, Erasmus+) are fresh. Needs the NETLIFY_BUILD_HOOK variable, see docs/DEPLOY.md.
export default async () => {
  const hook = process.env.NETLIFY_BUILD_HOOK;
  if (!hook) return console.warn('NETLIFY_BUILD_HOOK is not set: no weekly rebuild.');
  const res = await fetch(hook, { method: 'POST' });
  if (!res.ok) throw new Error(`Build hook answered ${res.status}`);
};

export const config = { schedule: '41 14 30 11 *' };
