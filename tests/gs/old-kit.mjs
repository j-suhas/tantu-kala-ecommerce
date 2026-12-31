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
/** "01 Jan 2026, 12:05 AM", as the script of the old shop writes a time. */
export function oldTimeText(at) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h12' })
    .formatToParts(at).map((x) => [x.type, x.value]));
  const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(p.month) - 1];
  return `${p.day} ${month} ${p.year}, ${p.hour === '00' ? '12' : p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
}
/**
 * The row of the old tab for a message of the old site, as its cells hold it when the script could not read a price list.
 * Compared with the script itself before that left this repository, see work/FIX/old-path-tests.md.
 */
export function oldRowOf(o) {
  const c = o.customer;
  // Text that begins like a formula was kept as text; other text of digits only becomes a number in Sheets.
  const cell = (v) => (typeof v === 'string' && !/^[=+@-]/.test(v) && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : (v ?? ''));
  const values = [
    oldTimeText(new Date(o.createdAt)), o.ref, o.items.map((i) => `${i.qty}x ${i.name} @${i.price}`).join('\n'), o.itemCount, o.subtotal,
    o.coupon ? `${o.coupon.percentOff}% (-${o.coupon.discount})` : '', o.payable, '', 'n/a', c.name, c.phone,
    [c.address, c.city, c.state].filter(Boolean).join(', '), c.pincode, c.note, 'NEW',
  ];
  return Object.fromEntries(HEAD.map((h, i) => [h, cell(values[i])]));
}
/** A cell with a live formula, and what it shows. */
export const formula = (text, value) => ({ formula: text, value });
/** The harness has no getFormulas. Only the old tab is read with it, so it is added here. */
function withFormulas(s) {
  const { SpreadsheetApp } = s.ctx;
  const { getActiveSpreadsheet } = SpreadsheetApp;
  const read = (sheet) => ({
    ...sheet,
    getRange: (r, c, nr = 1, nc = 1) => Object.assign(sheet.getRange(r, c, nr, nc), {
      getFormulas: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_x, j) => s.formulas[`${r + i},${c + j}`] ?? '')),
    }),
  });
  s.ctx.SpreadsheetApp = { ...SpreadsheetApp, getActiveSpreadsheet: () => {
    const book = getActiveSpreadsheet();
    return { ...book, getSheetByName: (name) => { const t = book.getSheetByName(name); return t && name === OLD ? read(t) : t; } };
  } };
  return s;
}
/** Puts the old tab in, in place of an earlier one. Cells are taken as they are. */
export function oldTab(s, rows, head = HEAD) {
  const t = s.sheet(OLD) ?? s.addSheet(OLD);
  s.formulas = {};
  t.rows = [[...head], ...rows.map((r, i) => head.map((h, j) => {
    if (!r[h]?.formula) return r[h] ?? '';
    s.formulas[`${i + 2},${j + 1}`] = r[h].formula;
    return r[h].value;
  }))];
  t.maxRows = Math.max(1000, t.rows.length);
  t.maxCols = Math.max(26, head.length);
  return s;
}
export const shopWith = (rows, props = {}, head) => {
  const s = oldTab(withFormulas(readyScript({ now: LATER, props: { ...SETUP, OWNER_EMAIL: 'owner (fake)', ...props } })), rows, head);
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
  s.addSheet('Sheet1');
  return s;
}
