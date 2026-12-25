// Final review 3.7: two switches that must agree. The status page finds only orders of the new checkout
// (and ones the shop writes into the sheet), so it must stay closed while the old cart takes the orders.
import { expect, test } from 'vitest';
import { STATUS_OPEN } from '../../src/components/status/open';
import { SITE } from '../../src/config/site.mjs';

const ALLOWED: [statusOpen: boolean, ordering: string][] = [
  [false, 'old'],
  [false, 'whatsapp'],
  [false, 'site'],
  [true, 'whatsapp'],
  [true, 'site'],
];

test('the status page and the way orders are taken are an allowed pair', () => {
  expect(
    ALLOWED,
    'The order status page is open (STATUS_OPEN in src/components/status/open.ts) while ordering is \'old\' in src/config/site.mjs. It cannot find orders from the old cart: close the page, or switch ordering first.',
  ).toContainEqual([STATUS_OPEN, SITE.ordering]);
});
