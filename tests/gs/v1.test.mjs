// The v1 path of Code.gs, through the loader that holds every .gs file (F-6).
import { expect, test } from 'vitest';
import { createScript, SETUP } from './harness.mjs';

const v1Order = (over = {}) => ({
  ref: 'TK-0101-FA4E',
  createdAt: '2026-01-01T06:30:00.000Z',
  items: [{ slug: 'sample-keychain', name: 'Sample Keychain', price: 250, qty: 1 }],
  itemCount: 1,
  subtotal: 250,
  coupon: null,
  shipping: 0,
  payable: 250,
  customer: { name: 'Sample Customer', phone: '9000000001', address: '1 Sample Street, Sample Area', pincode: '411038' },
  ...over,
});
const script = () => createScript({ props: { ...SETUP, NOTIFY_EMAIL: 'owner (fake)' } });

test('a v1 order is one row in Orders and one email, as today', () => {
  const s = script();
  expect(s.post(v1Order())).toEqual({ ok: true });
  expect(s.rows('Orders')).toHaveLength(1);
  expect(s.rows('Orders')[0]).toMatchObject({ 'Order Ref': 'TK-0101-FA4E', 'Match?': 'YES', Status: 'NEW' });
  expect(s.g.mail).toHaveLength(1);
});

test('"I have paid" in the v1 form moves the row to CLAIMED PAID', () => {
  const s = script();
  s.post(v1Order());
  expect(s.post({ action: 'claim-paid', ref: 'TK-0101-FA4E' })).toEqual({ ok: true });
  expect(s.rows('Orders')[0].Status).toBe('CLAIMED PAID');
});
