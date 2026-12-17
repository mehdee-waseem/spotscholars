import { describe, it, expect } from 'vitest';
import { status, isClosed, nextDeadline, sortForStudents } from '../src/lib/applyDirect.js';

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
