// Helpers for the "Apply directly" list (src/data/direct-apply.json).
// Dates are ISO strings (YYYY-MM-DD); `opens` may be just a month (YYYY-MM) when the
// school gives no day. `today` is passed in so tests can fix it.

export const STATUS = [
  ['open', 'Open now'],
  ['dec-jan', 'Opens in December or January'],
  ['feb-mar', 'Opens in February or March'],
  ['later', 'Opens later'],
  ['deadline', 'Deadline published, opening date not'],
  ['tbc', 'Dates not published yet']
];

// The next deadline that has not passed, or '' when none is published.
export function nextDeadline(x, today) {
  return (x.deadlines || []).filter(d => d >= today).sort()[0] || '';
}

// A programme is gone from the list once its last published deadline has passed.
export function isClosed(x, today) {
  return (x.deadlines || []).length > 0 && !nextDeadline(x, today);
}

export function status(x, today) {
  if (isClosed(x, today)) return 'closed';
  if (!x.opens) return x.deadlines?.length ? 'deadline' : 'tbc';
  // A month without a day only counts as open once that month is over.
  if (x.opens.length === 7 ? x.opens < today.slice(0, 7) : x.opens <= today) return 'open';
  const month = Number(x.opens.slice(5, 7));
  if (month === 12 || month === 1) return 'dec-jan';
  if (month === 2 || month === 3) return 'feb-mar';
  return 'later';
}

// Open programmes first (closest deadline first), then the others by the date they open.
export function sortForStudents(list, today) {
  const rank = x => ['open', 'deadline', 'dec-jan', 'feb-mar', 'later', 'tbc'].indexOf(status(x, today));
  const when = x => (['open', 'deadline'].includes(status(x, today)) ? nextDeadline(x, today) : x.opens) || '9999';
  return [...list].sort((a, b) => rank(a) - rank(b) || when(a).localeCompare(when(b)) || a.title.localeCompare(b.title));
}

export const daysLeft = (d, today) => Math.round((new Date(d) - new Date(today)) / 864e5);
