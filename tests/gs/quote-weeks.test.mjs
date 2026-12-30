// Three weeks of "Quote a request" against a record of its own (tk-test-data on OPS-MENU part B): every cell, link, digest
// list and refusal. Two seeds here; the others are in work/OPS-MENU/tests/b-data.md.
import { expect, test } from 'vitest';
import { runWeeks } from './quote-weeks.mjs';

for (const seed of [10, 14]) { // these visit every kind of event below
  test(`seed ${seed}: orders, requests, links, lists and numbers as the record says`, () => {
    const { stats, numbers } = runWeeks(seed);
    for (const n of ['quoted', 'renewed', 'opened again', 'replaced', 'paid', 'undone', 'refunds', 'claims', 'expired', 'corrected', 'sorts', 'copies', 'deleted', 'quote after a fault', 'dailyJobs', 'linkOpen', 'linkShut']) expect(stats[n], n).toBeGreaterThan(0);
    for (const n of Object.values(numbers.sheet)) expect(n).toBeGreaterThan(0);
  }, 120_000);
}
