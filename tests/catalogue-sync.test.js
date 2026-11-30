// The catalogue must follow Campus France: programmes removed there must not stay on the
// site (their Campus France page says "Unknown program"), and new ones must appear.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mergeLive } from '../src/components/Catalogue.jsx';
import { cleanTitle, cleanUrl, toRows } from '../netlify/functions/_catalogue.js';

const row = (id, title, inst, url = '', fee = '', length = '') => [id, title, inst, 26, '16', url, fee, length, 1, 1, 1];
const saved = { updated: '2026-11-05', insts: [['Old school', 'Lyon', 3], ['ENSAM', 'Paris', 8]], rows: [row(2234, 'Removed', 0, 'https://old.fr'), row(1, 'Kept', 1, 'https://kept.fr', '243 EUR', '1 year')] };
const live = { updated: '2026-11-30', insts: [['ENSAM', 'Paris', 8]], rows: [row(1, 'Kept (renamed)', 0), row(9, 'New', 0)] };

describe('mergeLive', () => {
  it('drops programmes Campus France removed and adds new ones', () => {
    expect(mergeLive(saved, live).rows.map(r => r[0])).toEqual([1, 9]);
  });

  it('keeps website, fee and length from the saved copy, everything else from the live list', () => {
    expect(mergeLive(saved, live).rows[0]).toEqual(row(1, 'Kept (renamed)', 0, 'https://kept.fr', '243 EUR', '1 year'));
    expect(mergeLive(saved, live).insts).toBe(live.insts);
    expect(mergeLive(saved, live).updated).toBe('2026-11-30');
  });

  it('works with only one of the two sources', () => {
    expect(mergeLive(saved, null)).toBe(saved);
    expect(mergeLive(saved, { error: 'Catalogue unavailable' })).toBe(saved);
    expect(mergeLive(null, live).rows).toHaveLength(2);
    expect(mergeLive(null, null)).toBeNull();
  });
});

describe('cleaning Campus France data', () => {
  it('removes editors\' notes from titles and leaves normal titles alone', () => {
    expect(cleanTitle('DECEMBRE 2026 A METTRE A JOUR DERNIERE MaJ JANVIER 2022 !! Master of Science in IoT')).toBe('Master of Science in IoT');
    expect(cleanTitle('OCTOBRE 2026 A REVOIR N\'A PAS ETE MIS A JOUR DEPUIS OCTOBRE 2020!!!! Master 2 Chemistry')).toBe('Master 2 Chemistry');
    expect(cleanTitle('Law &amp; Economics')).toBe('Law & Economics');
  });

  it('keeps one valid website address', () => {
    expect(cleanUrl('https://a.fr/x ; https://b.fr/y')).toBe('https://a.fr/x');
    expect(cleanUrl('https://a.fr/msc a.fr/msc')).toBe('https://a.fr/msc');
    expect(cleanUrl('https://a.fr/?utm_source=Campus France&b=1')).toBe('https://a.fr/?utm_source=Campus%20France&b=1');
    expect(cleanUrl('a.fr')).toBe('');
    expect(cleanUrl(undefined)).toBe('');
  });

  it('builds 11-column rows with shared institutions', () => {
    const p = { programLabel: 'MSc', institutionLabel: 'ENSAM', institutionCity: 'Paris', regionId: 8, domainListid: '90000,160000', levelObtainedId: 26, diplomaIsNational: 1, hasNatfee: 2, taughtenAll: 1 };
    const { insts, rows } = toRows([{ ...p, programId: 1 }, { ...p, programId: 2 }], { 1: { url: 'https://a.fr' } });
    expect(insts).toEqual([['ENSAM', 'Paris', 8]]);
    expect(rows[0]).toEqual([1, 'MSc', 0, 26, '9.16', 'https://a.fr', '', '', 1, 0, 1]);
    expect(rows[1]).toHaveLength(11);
  });

  it('sends moved programme pages to https addresses', () => {
    const moved = JSON.parse(readFileSync(new URL('../scripts/moved-links.json', import.meta.url), 'utf8'));
    for (const [from, to] of Object.entries(moved)) { expect(to).toMatch(/^https:\/\//); expect(to).not.toBe(from); }
  });
});
