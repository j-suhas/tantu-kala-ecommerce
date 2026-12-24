// The v1 path of Code.gs, through the loader that holds every .gs file (F-6).
import { expect, test } from 'vitest';
import { TEST_SHEET, createScript, SETUP } from './harness.mjs';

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

test('the "Came from" and device lines of the owner email cannot become a link', () => {
  const evil = ['https://evil.example/pay?x=1', 'evil.example', 'www.evil.example/a', 'mailto:a@evil', 'x\nhttps://evil.example', '//evil.example', 'javascript:alert(1)', 'instagram.evil.example', '\u202eevil.example'];
  for (const text of evil) {
    const s = script();
    const signals = { entryRef: text, utm: text, lang: text, tz: text, screen: text, ua: text };
    s.post(v1Order({ signals }));
    const block = s.g.mail[0][2].split('Device & source')[1].split('Verify the UPI')[0];
    expect(block).toContain('Came from:');
    expect(block).not.toMatch(/[\w-]\.[a-z]{2,}|:\/\/|www\.|@|mailto:|javascript:|\u202e/i);
    expect(block.trim().split('\n')).toHaveLength(4); // Device, Language, Screen, Came from: no forged line
  }
  const s = script();
  s.post(v1Order({ signals: { entryRef: 'www.instagram.com', utm: 'instagram/social/diwali', lang: 'en-IN', tz: 'Asia/Kolkata' } }));
  const body = s.g.mail[0][2];
  expect(body).toContain('Came from: Instagram (www[.]instagram[.]com)  [utm: instagram/social/diwali]');
  expect(body).toContain('Language:  en-IN     Timezone: Asia/Kolkata');
});

test('R-44: a test copy without NOTIFY_EMAIL sends no email; the live copy keeps its addresses', () => {
  const test = createScript();
  test.post(v1Order());
  expect(test.rows('Orders')).toHaveLength(1);
  expect(test.g.mail).toEqual([]);
  const mails = (props) => {
    const s = createScript({ props });
    s.post(v1Order());
    expect(s.rows('Orders')).toHaveLength(1);
    return s.g.mail.length;
  };
  expect(mails({})).toBe(1);
  // Only a copy with neither of the two is the live one. A slip in either must not reach the real inboxes.
  for (const ENV of ['test', 'Test', ' TEST ', 'tset', 'production', '']) expect(mails({ ENV }), ENV).toBe(0);
  for (const TEST_SHEET_ID of [TEST_SHEET, '']) expect(mails({ TEST_SHEET_ID })).toBe(0);
  expect(mails({ ENV: 'tset', NOTIFY_EMAIL: 'owner (fake)' })).toBe(1);
});

test('B2: v1 also flushes right after it gets the lock', () => {
  const s = script();
  s.post(v1Order());
  expect(s.g.ops.slice(s.g.ops.indexOf('lock'), s.g.ops.indexOf('lock') + 2)).toEqual(['lock', 'flush']);
});
