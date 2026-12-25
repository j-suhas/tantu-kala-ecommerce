// A made-up tab of the old shop, for the tests of Migrate.gs (MIG-1). Phones come from tests/contracts/load.mjs.
import { PHONE } from '../contracts/load.mjs';
import { createScript, readyScript, SETUP } from './harness.mjs';

export const OLD = 'Old orders';
export const HEAD = ['Timestamp', 'Order Ref', 'Items', 'Item Count', 'Subtotal (INR)', 'Coupon', 'To Pay (client)', 'Verified Total', 'Match?', 'Name', 'Phone', 'Address', 'Pincode', 'Note', 'Status'];
/** A day after the last old order below. */
export const LATER = Date.parse('2026-01-10T06:30:00.000Z');
export const NAME = 'Sample Customer';
export const STREET = '1 Sample Street, Sample Area, Pune, Maharashtra';
export const refOf = (i) => `TK-0101-${i.toString(16).toUpperCase().padStart(4, '0')}`;
/** Another made-up phone for each number. */
export const phoneOf = (i) => Number(`91${Number(PHONE) + 100 + i}`);

/** One row as the live script writes it. Its phone is a number: Sheets made one of +91... */
export const old = (i, over = {}) => ({
  Timestamp: '01 Jan 2026, 09:30 AM', 'Order Ref': refOf(i), Items: '2x Sample Rakhi Red @180\n1x Sample Keychain @140', 'Item Count': 3, 'Subtotal (INR)': 500,
  Coupon: '20% (-100)', 'To Pay (client)': 400, 'Verified Total': 400, 'Match?': 'YES', Name: NAME, Phone: phoneOf(i), Address: STREET, Pincode: 411038, Note: '', Status: 'NEW', ...over,
});
/** Puts the old tab in, in place of an earlier one. Cells are taken as they are. */
export function oldTab(s, rows, head = HEAD) {
  const t = s.sheet(OLD) ?? s.addSheet(OLD);
  t.rows = [[...head], ...rows.map((r) => head.map((h) => r[h] ?? ''))];
  t.maxRows = Math.max(1000, t.rows.length);
  t.maxCols = Math.max(26, head.length);
  return s;
}
export const shopWith = (rows, props = {}, head) => {
  const s = oldTab(readyScript({ now: LATER, props: { ...SETUP, OWNER_EMAIL: 'owner (fake)', ...props } }), rows, head);
  s.g.ops.length = 0;
  return s;
};
/** Starts a menu item and answers its windows. Gives the text of the last one. */
export function run(s, item, ...answers) {
  s.g.answers = answers;
  s.g.dialogs.length = 0;
  s.g.canAsk = true; // also when the harness does not know the item yet
  try { s.ctx[item](); } finally { s.g.canAsk = false; }
  return s.g.dialogs.at(-1)?.text ?? '';
}
export const bringIn = (s) => run(s, 'bringInOldOrders', 'YES');
export const newRows = (s) => s.rows('Orders').filter((r) => r.channel === 'legacy');
/** What the tabs hold, in no order and without the Log. */
export const contents = (s) => ['Orders', 'OrderItems', 'Customers'].map((t) => s.rows(t).map((r) => JSON.stringify(r)).sort());

const secret = (letter) => letter.repeat(43);
/** The properties of a live copy that is set up right. All made up here. */
export const LIVE = {
  ENV: 'production', SITE_URL: 'https://tantukala.embox.in', PAY_TOKEN_SECRET: secret('p'), BUILD_TOKEN: secret('b'),
  OWNER_EMAIL: ['owner', 'shop.invalid'].join('@'),
  DEPLOY_HOOK_PRODUCTION: ['https://api.cloudflare.com/client/v4/workers/builds', 'deploy_hooks', 'made-up'].join('/'),
};
export function liveScript(props = {}) {
  const s = createScript({ now: LATER, props: { ...LIVE, ...props } });
  s.ctx.V1_ENABLED = false;
  s.addSheet('Sheet1');
  return s;
}
