// The owner's month of about 200 orders over New Year, and over 29 February, against a record of its own (year-end.mjs).
import { describe, expect, test } from 'vitest';
import { midnight, runYearEnd } from './year-end.mjs';

const NEW_YEAR = midnight('2027-01-01');
const LEAP = midnight('2028-02-29');
const around = (t) => [[t - 1000, 'site'], [t - 1, 'site'], [t, 'site'], [t + 1000, 'site'], [t - 999, 'offsite'], [t + 1, 'offsite'], [t - 2, 'ask'], [t + 2, 'ask']];
const SEEDS = (process.env.YEAR_SEEDS ?? '1').split(' ').map(Number);

describe('every cell, every rupee and every email as the record says', () => {
  for (const seed of SEEDS) {
    test(`New Year, seed ${seed}`, () => {
      const { stats, orders } = runYearEnd(seed, { from: '2026-12-09', days: 34, instants: [...around(NEW_YEAR), [NEW_YEAR - 15_000, 'offsite over midnight'], [NEW_YEAR + 30 * 86_400_000 - 10_000, 'quote over midnight']] });
      if (process.env.YEAR_SEEDS) console.log(seed, orders, JSON.stringify(stats));
      expect(orders).toBeGreaterThan(180);
      for (const n of ['own price', 'off-site by the list', 'quotes', 'paid', 'shipped', 'refunds', 'expired', 'erased', 'backups', 'claims', 'cancelled by hand']) expect(stats[n], n).toBeGreaterThan(0);
    }, 120_000);
    test(`29 February, seed ${seed}`, () => {
      const { stats } = runYearEnd(seed + 100, { from: '2028-02-16', days: 28, instants: [...around(LEAP), ...around(LEAP + 86_400_000), [LEAP - 12_000, 'quote over midnight'], [LEAP + 86_400_000 - 15_000, 'offsite over midnight']] });
      expect(stats['days compared']).toBeGreaterThan(27);
    }, 120_000);
  }
});
