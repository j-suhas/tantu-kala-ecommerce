// L3-3: an order that the cart of version 1 left on the phone. Only a whole record of the last 3 days is shown.
import { expect, it } from 'vitest';
import { oldOrder } from '../../src/components/checkout/old-order';

const NOW = Date.parse('2026-12-26T10:00:00Z');
const HOUR = 3_600_000;
const kept = { ref: 'TK-2512-E915', payable: 490, ts: NOW - HOUR };

it('a real record of version 1', () => {
  expect(oldOrder(kept, NOW)).toEqual({ ref: 'TK-2512-E915', total: 490 });
  expect(oldOrder({ ...kept, ts: NOW - 72 * HOUR, claimed: true }, NOW)).not.toBeNull();
});

it.each([
  null, undefined, 5, 'x', [], {},
  { ...kept, ts: NOW - 72 * HOUR - 1 }, { ...kept, ts: undefined }, { ...kept, ts: '1' },
  { ...kept, ref: '<b>TK-2512-E915' }, { ...kept, ref: 'TK-261225-ABCD' }, { ...kept, ref: ['TK-2512-E915'] },
  { ...kept, payable: 0 }, { ...kept, payable: -1 }, { ...kept, payable: 1.5 }, { ...kept, payable: '490' },
])('nothing of %j', (record) => expect(oldOrder(record, NOW)).toBeNull());
