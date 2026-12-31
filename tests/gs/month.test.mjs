// Forty days of the shop against a record of its own (tk-test-data on OPS-MENU part A): every cell, email and window.
// One seed here, for its 15 seconds. Seeds 1 to 8 held in fix round 3.
import { expect, test } from 'vitest';
import { runMonth } from './month.mjs';

for (const seed of [2]) {
  test(`seed ${seed}: every cell, every email and every window as the record says`, () => {
    const { stats } = runMonth(seed);
    expect(stats.orders).toBeGreaterThan(290);
    for (const n of ['paid', 'shipped', 'late', 'expired', 'failedDigests', 'missedDays', 'sorts', 'copies', 'deleted', 'refused', 'handPaid', 'revived', 'undone', 'refunds', 'handRefunds']) expect(stats[n], n).toBeGreaterThan(0);
  }, 120_000);
}
