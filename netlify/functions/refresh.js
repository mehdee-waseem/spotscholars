// Runs by itself every 6 hours: opens the two Erasmus+ lists so that Netlify reads the sources
// again, even when nobody visits the site.
export default async () => {
  for (const kind of ['short', 'volunteering']) {
    const res = await fetch(`${process.env.URL}/api/erasmus?kind=${kind}`);
    console.log(`Erasmus+ ${kind}: ${res.status}`);
  }
};

export const config = { schedule: '0 */6 * * *' };
