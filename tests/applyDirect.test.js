import { describe, it, expect } from 'vitest';
import { status, isClosed, nextDeadline, sortForStudents, matchesQuery } from '../src/lib/applyDirect.js';

const today = '2026-12-17';
const p = (title, extra) => ({ title, deadlines: [], opens: '', ...extra });

describe('apply-direct dates', () => {
  it('is open between the opening date and the deadline', () => {
    expect(status(p('a', { opens: '2026-10-28', deadlines: ['2027-01-14'] }), today)).toBe('open');
  });

  it('is open on the opening day itself', () => {
    expect(status(p('a', { opens: today }), today)).toBe('open');
  });

  it('groups future openings by month', () => {
    expect(status(p('a', { opens: '2027-01-14' }), today)).toBe('dec-jan');
    expect(status(p('a', { opens: '2027-02-01' }), today)).toBe('feb-mar');
    expect(status(p('a', { opens: '2027-04-01' }), today)).toBe('later');
  });

  it('does not call a month-only opening "open" until that month is over', () => {
    expect(status(p('a', { opens: '2026-12' }), today)).toBe('dec-jan');
    expect(status(p('a', { opens: '2026-11' }), today)).toBe('open');
  });

  it('separates "deadline only" from "no dates at all"', () => {
    expect(status(p('a', { deadlines: ['2027-03-31'] }), today)).toBe('deadline');
    expect(status(p('a'), today)).toBe('tbc');
  });

  it('closes the day after the last deadline, but not on the deadline day', () => {
    const x = p('a', { opens: '2026-10-01', deadlines: ['2026-12-17'] });
    expect(isClosed(x, today)).toBe(false);
    expect(isClosed(x, '2026-12-18')).toBe(true);
    expect(status(x, '2026-12-18')).toBe('closed');
  });

  it('picks the next deadline that has not passed', () => {
    const x = p('a', { deadlines: ['2027-05-31', '2026-12-01', '2027-01-14'] });
    expect(nextDeadline(x, today)).toBe('2027-01-14');
    expect(nextDeadline(p('a'), today)).toBe('');
  });

  it('sorts open programmes by closest deadline, then upcoming ones by opening date', () => {
    const list = [
      p('tbc'),
      p('opens-feb', { opens: '2027-02-01' }),
      p('open-late', { opens: '2026-11-01', deadlines: ['2027-03-31'] }),
      p('open-soon', { opens: '2026-11-01', deadlines: ['2027-01-14'] }),
      p('opens-jan', { opens: '2027-01-14' })
    ];
    expect(sortForStudents(list, today).map(x => x.title)).toEqual(['open-soon', 'open-late', 'opens-jan', 'opens-feb', 'tbc']);
  });
});

describe('apply-direct search', () => {
  const ens = { title: "Master's degree in Advanced Economics", field: 'Social sciences, politics & economics', institution: 'École normale supérieure de Lyon', city: 'Lyon' };
  const ujm = { title: "Master's degree (M2) in Life Sciences - Sensors", field: 'Sciences, environment & maths', institution: 'Université Jean Monnet Saint-Étienne', city: 'Saint-Etienne' };
  const ipp = { title: "Master's Degree (M1) in Mathematics", field: 'Sciences, environment & maths', institution: 'Institut Polytechnique de Paris', city: 'Palaiseau' };

  it('matches everything when the search is empty', () => {
    expect(matchesQuery(ens, '')).toBe(true);
    expect(matchesQuery(ens, '   ')).toBe(true);
  });
  it('finds a university by its short name', () => {
    expect(matchesQuery(ens, 'ENS')).toBe(true);
    expect(matchesQuery(ipp, 'IP Paris')).toBe(true);
    expect(matchesQuery(ujm, 'ujm')).toBe(true);
  });
  it('ignores accents and capital letters', () => {
    expect(matchesQuery(ujm, 'saint etienne')).toBe(true);
    expect(matchesQuery(ens, 'ecole normale')).toBe(true);
  });
  it('needs every word, in any order', () => {
    expect(matchesQuery(ens, 'lyon economics')).toBe(true);
    expect(matchesQuery(ens, 'lyon physics')).toBe(false);
  });
  it('matches short words only as whole words', () => {
    expect(matchesQuery(ujm, 'ENS')).toBe(false); // "Sensors" is not ENS
    expect(matchesQuery(ujm, 'm2')).toBe(true);
  });
  it('still finds part of a longer word', () => {
    expect(matchesQuery(ipp, 'mathem')).toBe(true);
  });
  it('finds Artificial Intelligence when you type AI', () => {
    expect(matchesQuery({ ...ens, title: 'Master in Artificial intelligence' }, 'AI')).toBe(true);
    expect(matchesQuery(ens, 'AI')).toBe(false);
  });
});
