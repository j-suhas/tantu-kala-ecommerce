// What the tests of the owner's menu and of the daily jobs share (OPS-MENU).
import { OTHER_PHONE } from '../contracts/load.mjs';
import { HOUR, NOON, readyScript, SETUP } from './harness.mjs';

export const DAY = 24 * HOUR;
export const at = (ms) => new Date(NOON + ms);
export const ME = 'TK-260101-AAAA';
export const NEXT = 'TK-260101-BBBB';
export const UTR = '600112345678';
export const OWNER = 'owner (fake)';
export const OTHER = `+91${OTHER_PHONE}`;

export const shop = (props, more = {}) => readyScript({ props: { ...SETUP, OWNER_EMAIL: OWNER, ...props }, ...more });
/** An order that adds up, with one item. `over` changes cells of the row. */
export function put(s, ref, over = {}, items = 1) {
  s.seed('Orders', {
    ref, key: `key-${ref}`, payloadHash: 'h', createdAt: at(-HOUR), channel: 'website', name: 'Sample Customer', phone: '+919000000001',
    address: '1 Sample Street', pincode: '411038', city: 'Pune', note: 'Sample note.', itemsSubtotal: 500, discount: 100, delivery: 89, wrapFee: 30, total: 519,
    status: 'Placed', statusAt: at(-HOUR), ...over,
  });
  for (let i = 0; i < items; i++) s.seed('OrderItems', { ref, slug: 'sample-rakhi-red', qty: 1, pieces: 1, units: 1, unitPrice: 500, lineTotal: i ? 0 : (over.itemsSubtotal ?? 500) });
  return s;
}
export const row = (s, ref) => s.rows('Orders').find((r) => r.ref === ref);
export const customer = (s, i = 0) => s.rows('Customers')[i];
export const drop = (s, ref) => { const { rows } = s.sheet('Orders'); rows.splice(rows.findIndex((r) => r[0] === ref), 1); };
export const flip = (s) => { const { rows } = s.sheet('Orders'); rows.push(...rows.splice(1).reverse()); };
export const select = (s, ref) => { s.g.active = { tab: 'Orders', row: s.sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1 }; };
/** Selects the order, starts the menu item and answers its dialogs. Gives the text of the last one. */
export function start(s, item, ref, ...answers) {
  if (ref) select(s, ref);
  s.g.answers = answers;
  s.g.dialogs.length = 0;
  s.ctx[item]();
  return s.g.dialogs.at(-1)?.text ?? '';
}
/** Everything in the book as text, to see that nothing changed. */
export const all = (s) => JSON.stringify(s.g.sheets.map((t) => [t.name, t.rows]));
