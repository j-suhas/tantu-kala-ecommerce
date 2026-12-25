// "Log off-site order" (L6-1 part A; OPS-1, R-05, R-08, R-24, R-32, R-33; LLD-06 section 6).
import { describe, expect, test } from 'vitest';
import fixture from '../fixtures/pricing-cases.json';
import { load, OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { during, example, MINUTE, NOON, probe, readyScript } from './harness.mjs';
import { all, DAY, OWNER, shop, UTR } from './owner-kit.mjs';

const NAME = 'Sample Customer';
const ADDRESS = '1 Sample Street, Pune 411038';
const RED = '1 sample rakhi red'; // ₹180 and ₹89 delivery
const feed = () => structuredClone(load('pricing-feed').feed);

/** Starts the menu item and answers its windows. Gives the text of the last one. An answer null closes a window. */
function log(s, ...answers) {
  s.g.answers = answers;
  s.g.dialogs.length = 0;
  s.ctx.logOffsiteOrder();
  expect(s.g.answers, 'answers nobody asked for').toEqual([]);
  return s.g.dialogs.at(-1)?.text ?? '';
}
const five = (pieces = RED, over = {}) => [over.channel ?? '', pieces, over.name ?? NAME, over.phone ?? PHONE, over.address ?? ADDRESS];
const orders = (s) => s.rows('Orders');
const items = (s) => s.rows('OrderItems');
const texts = (s) => s.g.dialogs.map((d) => d.text);
/** The last window before the save. */
const summary = (s) => texts(s).filter((t) => /TOTAL|Nothing is saved yet/.test(t)).at(-1);
const totalIn = (text) => Number(/TOTAL: ₹(\d+)/.exec(text)[1]);
const STOP = [null, 'CLOSE'];

test('six windows for a simple order: the row is that of an order from the site, with its channel', () => {
  const s = shop();
  const text = log(s, ...five(), '');
  expect(s.g.dialogs).toHaveLength(7); // the last one has the message
  const [row] = orders(s);
  const site = readyScript();
  const r = structuredClone(example('order.create', 'smallest order').request);
  r.payload.customer = { name: NAME, phone: PHONE, address: '1 Sample Street, Pune', pincode: '411038' };
  expect(site.post(r).ok).toBe(true);
  const [wanted] = orders(site);
  const own = { ref: row.ref, key: row.key, payloadHash: row.payloadHash, channel: 'whatsapp' };
  expect(row).toEqual({ ...wanted, source: '', ...own });
  expect(items(s)).toEqual(items(site).map((i) => ({ ...i, ref: row.ref })));
  expect(s.rows('Customers')).toEqual(site.rows('Customers').map((c) => ({ ...c, channelFirst: 'whatsapp' })));
  expect(text).toContain(`${row.ref} is saved, ₹269`);
  const link = new URL(/https:\S+/.exec(text)[0]);
  const parts = new URLSearchParams(link.hash.slice(1));
  expect(s.post({ v: 1, action: 'order.payInfo', buildId: 'b1', hp: '', payload: { ref: parts.get('ref'), payToken: parts.get('t') } }).data).toEqual({ amount: 269 });
  expect(text.split('Copy this')[1]).not.toMatch(new RegExp(`${PHONE}|Sample|411038`));
  expect(s.g.mail).toEqual([]);
});

test('the channel: a number, empty is WhatsApp', () => {
  for (const [typed, channel] of [['', 'whatsapp'], ['1', 'whatsapp'], ['2', 'instagram'], ['3', 'in-person']]) {
    const s = shop();
    log(s, ...five(RED, { channel: typed }), '');
    expect(orders(s)[0].channel).toBe(channel);
    expect(s.rows('Customers')[0].channelFirst).toBe(channel);
  }
});

describe('the same bag has the same total as on the site: the shared price cases', () => {
  const usable = fixture.cases.filter((c) => c.expected.ok && Array.isArray(c.input.lines) && c.input.lines.every((l) => Number.isInteger(l.qty)) && /^[A-Za-z0-9]{4,16}$|^$/.test(c.input.code ?? ''));
  const serve = (c) => {
    const s = readyScript();
    s.g.now = Date.parse(typeof c.now === 'number' ? new Date(c.now).toISOString() : c.now);
    s.g.site = { code: 200, text: JSON.stringify({ products: fixture.products, settings: fixture.settings[c.settings], buildId: 'b1' }) };
    return s;
  };
  test('most cases can be typed', () => expect(usable.length).toBeGreaterThan(80));
  for (const c of usable)
    test(c.name, () => {
      const s = serve(c);
      const pieces = c.input.lines.map((l) => `${l.qty} ${l.slug}`).join(', ');
      const extras = [c.input.giftWrap === true ? 'wrap' : '', c.input.code ? `code ${c.input.code}` : ''].filter(Boolean).join('; ');
      if (c.expected.quoteOnly) {
        // No total from the list, as on the site: the next window asks for her price.
        log(s, ...five(pieces), null, ...STOP);
        expect(texts(s)[5]).toMatch(/Price of all pieces/);
        expect(orders(s)).toEqual([]);
        return;
      }
      log(s, ...five(pieces), '6', extras, '');
      const e = c.expected;
      const wanted = { itemsSubtotal: e.itemsSubtotal, discount: e.discount, delivery: e.delivery, wrapFee: e.wrapFee, total: e.total };
      expect(orders(s)[0]).toMatchObject(wanted);
      expect(totalIn(summary(s))).toBe(e.total);
    });
});

describe('pieces', () => {
  const lines = (s) => items(s).map((i) => [i.slug, i.qty]);
  test('part of a name, small letters, accents, the count in front or behind, several pieces', () => {
    const f = feed();
    f.products[0].name = 'Macramé Rakhi, Red';
    f.products.push({ ...f.products[0], slug: 'sample-3d-heart', name: '3 D Heart' });
    for (const [typed, wanted] of [
      ['2 macrame', [['sample-rakhi-red', 2]]], ['red RAKHI x 3', [['sample-rakhi-red', 3]]], ['2x sample-rakhi-red', [['sample-rakhi-red', 2]]], ['rakhi red', [['sample-rakhi-red', 1]]],
      ['3 d heart', [['sample-3d-heart', 1]]], ['2 3 D heart', [['sample-3d-heart', 2]]], ['1 macramé; 2 3d', [['sample-rakhi-red', 1], ['sample-3d-heart', 2]]],
    ]) {
      const s = shop();
      s.g.site = { code: 200, text: JSON.stringify(f) };
      log(s, ...five(typed), '');
      expect(lines(s), typed).toEqual(wanted);
    }
  });
  test('more than one fits: a list to choose from', () => {
    const s = shop();
    log(s, '', '2 combo', '1', ...five().slice(2), '');
    expect(texts(s)[2]).toMatch(/1 {2}Sample Combo\n2 {2}Sample Combo With A Gap/);
    expect(lines(s)).toEqual([['sample-combo', 2]]);
  });
  test('initials and colour are asked, by the limits of the shop, and saved in its words', () => {
    const s = shop();
    log(s, '', '1 keychain', 'ABCD', '', 'AB', '3', '2', ...five().slice(2), '');
    expect(items(s)[0].personalisation).toBe('Initials: AB; Thread colour: Sample colour 2');
    expect(summary(s)).toContain('Sample Keychain (Initials: AB; Thread colour: Sample colour 2), ₹250');
  });
  test('closing a window in between leads back to the pieces', () => {
    const s = shop();
    log(s, '', '1 keychain', null, RED, ...five().slice(2), '');
    expect(lines(s)).toEqual([['sample-rakhi-red', 1]]);
  });
  test('what cannot be right is asked again, and says why', () => {
    const s = shop();
    log(s, '', '', '0 sample rakhi red', '1001 sample rakhi red', '2 unicorn', ',', 'other', 'other x', 'other 0 dolls', ...five().slice(1), '');
    expect(texts(s).slice(2, 10).map((t) => t.split('\n')[0]).join('|')).toMatch(/1 to 50 pieces.*How many.*How many.*no piece.*1 to 50.*behind "other".*behind "other".*How many/s);
    expect(orders(s)).toHaveLength(1);
  });
  test('sold out, or a combo with a gap: no list price, and the window names it', () => {
    for (const name of ['sold out', 'gap']) {
      const s = shop();
      log(s, ...five(name), ...STOP);
      expect(summary(s)).toMatch(/Not for sale now.*Sample (Sold Out|Combo With A Gap)/);
      expect(orders(s)).toEqual([]);
    }
  });
  test('too many pieces with that word: it asks for more of the name', () => {
    const f = feed();
    for (let i = 0; i < 16; i++) f.products.push({ ...f.products[0], slug: `sample-star-${i}`, name: `Star ${i}` });
    const s = shop();
    s.g.site = { code: 200, text: JSON.stringify(f) };
    log(s, '', 'star', ...STOP);
    expect(texts(s)[2]).toMatch(/^16 pieces have "star"/);
  });
  test('a hidden piece does not show up', () => {
    const f = feed();
    f.products[1].status = 'hidden';
    const s = shop();
    s.g.site = { code: 200, text: JSON.stringify(f) };
    log(s, '', '1 keychain', '1 sample-keychain', ...STOP);
    expect(texts(s)[2]).toMatch(/no piece/);
    expect(texts(s)[3]).toMatch(/no piece/);
  });
});

describe('customer and extras', () => {
  test('phone and address as copied from a chat', () => {
    const [a, b] = [PHONE.slice(0, 5), PHONE.slice(5)];
    for (const phone of [`+91 ${a} ${b}`, `0${PHONE}`, `${a}-${b}`, `\u202A+91\u00A0${a}\u00A0${b}\u202C`]) {
      const s = shop();
      log(s, ...five(RED, { phone }), '');
      expect(orders(s)[0].phone).toBe(`+91${PHONE}`);
    }
    for (const [typed, address, pincode] of [
      ['1 Sample Street, Pune - 411 038', '1 Sample Street, Pune', '411038'], ['1 Sample Street, Pune, Pin code: 411038', '1 Sample Street, Pune', '411038'],
      ['Flat 123456, Shopin 411038', 'Flat 123456, Shopin', '411038'], ['1 Sample Street, 411038, Pune', '1 Sample Street, Pune', '411038'],
    ]) {
      const s = shop();
      log(s, ...five(RED, { address: typed }), '');
      expect(orders(s)[0], typed).toMatchObject({ address, pincode });
    }
  });
  test('no pincode in the address: one more question', () => {
    const s = shop();
    log(s, ...five(RED, { address: '1 Sample Street, Pune' }), '41103', '411038', '');
    expect(orders(s)[0]).toMatchObject({ address: '1 Sample Street, Pune', pincode: '411038' });
  });
  test('a bad name, phone or address is asked again', () => {
    const s = shop();
    log(s, '9', '', RED, '', 'X1', NAME, '', PHONE.slice(1), `${PHONE} ${OTHER_PHONE}`, PHONE, 'Pune', ADDRESS, '');
    expect(orders(s)).toHaveLength(1);
  });
  test('wrap, code, message and note', () => {
    const s = shop();
    log(s, ...five('2 sample rakhi red'), '6', 'wrap; code sampleship; message Happy birthday: Asha!; note 2nd floor', '');
    expect(orders(s)[0]).toMatchObject({ giftWrap: true, wrapFee: 30, delivery: 0, offerLabel: 'SAMPLESHIP', giftMessage: 'Happy birthday: Asha!', note: '2nd floor', total: 390 });
  });
  test('a code that does not count says why; extras that cannot be read are asked again', () => {
    const s = shop();
    log(s, ...five(), '6', 'code SAMPLE10', '6', 'bow', 'wrap yes', 'wrap; wrap', 'code !', 'wrapping', '', '');
    expect(texts(s)[7]).toMatch(/not used: it has ended/);
    expect(orders(s)[0]).toMatchObject({ total: 269, giftWrap: false });
  });
  test('R-32: text that looks like a formula stays text, in every tab', () => {
    const s = shop();
    log(s, ...five('other =1+1 dolls', { address: '=HYPERLINK("x") Street 411038' }), '500', '89', '=2+2', '6', 'message =3+3; note +4', '');
    expect(orders(s)[0]).toMatchObject({ giftMessage: '=3+3', note: '+4', ownerNotes: 'Own price: =2+2', address: '=HYPERLINK("x") Street' });
    expect(items(s)[0].name).toBe('=1+1 dolls');
    expect(all(s)).not.toContain('#RAN');
  });
});

describe('her own price', () => {
  test('a piece that is not in the shop: one line "quote", a last day, and the reason only for her', () => {
    const s = shop();
    const text = log(s, ...five('other 3 blue crochet dolls'), '₹1,500', '120', 'made to a photo', '');
    const [row] = orders(s);
    expect(row).toMatchObject({ itemsSubtotal: 1500, discount: 0, delivery: 120, wrapFee: 0, total: 1620, offerLabel: '', status: 'Placed', quoteValidUntil: '2026-01-11', ownerNotes: 'Own price: made to a photo', check: '' });
    expect(items(s)).toEqual([expect.objectContaining({ ref: row.ref, slug: 'quote', name: '3 blue crochet dolls', qty: 1, pieces: 3, units: 3, unitPrice: 1500, lineTotal: 1500 })]);
    expect(text).toContain('₹1620');
    expect(text).toContain('until 2026-01-11');
    expect(text).not.toContain('made to a photo');
  });
  test('a price for "taken along" goes when an address is typed after all, and the other way round', () => {
    const s = shop();
    log(s, ...five('2 sample rakhi red', { address: '' }), '', '', '', '5', ADDRESS, '');
    expect(orders(s)[0]).toMatchObject({ itemsSubtotal: 360, delivery: 89, ownerNotes: '' });
  });
  test('30 seconds after a good price list nothing says that the site did not answer', () => {
    const s = shop();
    log(s, ...five().slice(0, 4), () => { s.g.now += 30_000; return ADDRESS; }, '');
    expect(orders(s)).toHaveLength(1);
    expect(texts(s).join()).not.toContain('did not answer');
  });
  test('taken along in person: no address, the goods at the price of the shop, three times Enter', () => {
    const s = shop();
    log(s, ...five('2 sample rakhi red', { channel: '3', address: '' }), '', '', '', '');
    expect(orders(s)[0]).toMatchObject({ channel: 'in-person', address: '', pincode: '', itemsSubtotal: 360, delivery: 0, total: 360, ownerNotes: 'Own price: taken along' });
    expect(items(s)[0]).toMatchObject({ slug: 'quote', name: '2 × Sample Rakhi Red', pieces: 2, lineTotal: 360 });
  });
  test('another price for pieces of the shop: both totals are shown, and "list" takes the shop again', () => {
    const s = shop();
    log(s, ...five(), 'price', '150', '', 'old friend', 'list', 'PRICE', '', '50', 'near by', '');
    const seen = texts(s).filter((t) => /TOTAL/.test(t)).map(totalIn);
    expect(seen).toEqual([269, 239, 269, 230]);
    expect(texts(s)[9]).toMatch(/your own price: old friend.*The shop says ₹269/);
    expect(orders(s)[0]).toMatchObject({ itemsSubtotal: 180, delivery: 50, total: 230 });
  });
  test('gift wrap and code with her own price: nothing is added to it', () => {
    const s = shop();
    log(s, ...five('2 sample rakhi red'), '6', 'wrap; code SAMPLESHIP', 'price', '400', '0', 'round sum', '');
    expect(orders(s)[0]).toMatchObject({ giftWrap: true, wrapFee: 0, offerLabel: '', total: 400 });
    expect(summary(s)).toMatch(/gift wrap \(in your price\); code SAMPLESHIP \(not used with your own price\)/);
  });
  test('a large piece or many pieces: the list has no total, and she types one', () => {
    for (const pieces of ['1 wall hanging', '26 sample rakhi red']) {
      const s = shop();
      log(s, ...five(pieces), '5000', '300', 'bulk price', '');
      expect(orders(s)[0]).toMatchObject({ total: 5300, quoteValidUntil: '2026-01-11' });
    }
  });
  test('other pieces: a price for the old ones does not stay', () => {
    const s = shop();
    log(s, ...five('other blue doll'), '500', '89', 'made to order', '2', '1 sample rakhi red', '');
    expect(orders(s)[0]).toMatchObject({ total: 269, quoteValidUntil: '', ownerNotes: '' });
  });
  test('amounts and reasons that cannot be right are asked again', () => {
    const s = shop();
    log(s, ...five('other blue doll'), '', '0', '-5', '12.50', 'abc', '99999999', '500', '', 'x', '89', '', 'no', 'made to order', '');
    expect(orders(s)[0]).toMatchObject({ itemsSubtotal: 500, delivery: 89 });
  });
  test('goods and delivery together stay within the largest total', () => {
    const s = shop();
    const max = s.ctx.ACTIONS_['order.create'].fields['clientTotals.total'].max;
    log(s, ...five('other blue doll'), String(max), String(max - 1), '2', '1', 'the most there is', '');
    expect(orders(s)[0].total).toBe(max);
  });
  test('closing a window of the price keeps everything else, and nothing is saved without a price', () => {
    const s = shop();
    log(s, ...five('other blue doll'), null, '', '500', '89', 'made to order', '');
    expect(texts(s)[6]).toMatch(/not in the price list/);
    expect(orders(s)[0].total).toBe(589);
  });
  test('Mark paid takes it, and the nightly check has nothing to say', () => {
    const s = shop();
    log(s, ...five('other blue doll'), '500', '89', 'made to order', '');
    const { ref } = orders(s)[0];
    s.g.active = { tab: 'Orders', row: 2 };
    s.g.answers = [UTR];
    s.ctx.markPaid();
    expect(orders(s)[0]).toMatchObject({ ref, status: 'Paid', paymentRef: UTR });
    expect(s.rows('Customers')).toEqual([expect.objectContaining({ paidOrders: 1, netRevenue: 500, channelFirst: 'whatsapp' })]);
    s.ctx.nightlyJob();
    expect(s.g.mail).toEqual([]);
  });
});

describe('a wrong entry costs nothing', () => {
  test('each line can be changed in the last window, and the total follows', () => {
    const s = shop();
    log(s, ...five(), '1', '2', '2', '2 sample rakhi red', '3', 'Sample Friend', '4', OTHER_PHONE, '5', '2 Sample Road, Delhi 110001', '6', 'wrap', '');
    expect(orders(s)[0]).toMatchObject({ channel: 'instagram', name: 'Sample Friend', phone: `+91${OTHER_PHONE}`, address: '2 Sample Road, Delhi', pincode: '110001', itemsSubtotal: 360, wrapFee: 30, total: 479 });
    expect(totalIn(summary(s))).toBe(479);
  });
  test('closed by mistake: No goes back to the same window, also in the middle', () => {
    const s = shop();
    log(s, '', RED, null, 'NO', NAME, PHONE, null, 'NO', ADDRESS, null, 'NO', '');
    expect(orders(s)).toHaveLength(1);
  });
  test('stopped at any window: nothing is written', () => {
    for (let n = 0; n <= 5; n++) {
      const s = shop();
      const before = all(s);
      log(s, ...five().slice(0, n), ...STOP);
      expect(all(s).replace(/\["PriceList",.*?\]\]\]/, ''), `window ${n}`).toBe(before.replace(/\["PriceList",.*?\]\]\]/, ''));
      expect(orders(s)).toEqual([]);
      expect(items(s)).toEqual([]);
    }
  });
  test('something else typed in the last window is no save', () => {
    const s = shop();
    log(s, ...five(), 'ok', '7', '0', 'constructor', ...STOP);
    expect(orders(s)).toEqual([]);
    expect(texts(s)[6]).toContain('"ok" is not one of the numbers');
  });
});

describe('the total shown is the total saved', () => {
  const dearer = () => { const f = feed(); f.products[0].price = 300; f.buildId = 'b2'; return { code: 200, text: JSON.stringify(f) }; };
  test('the price changes while the last window is open: she sees the new total before anything is saved', () => {
    const s = shop();
    log(s, ...five(), () => { s.g.site = dearer(); s.g.now += 10 * MINUTE; return ''; }, '');
    const shown = texts(s).filter((t) => /TOTAL/.test(t));
    expect(shown.map(totalIn)).toEqual([269, 359]);
    expect(shown[1]).toMatch(/^Nothing was saved: the price in the shop changed/);
    expect(orders(s).map((r) => r.total)).toEqual([359]);
  });
  test('her own price does not move with the shop', () => {
    const s = shop();
    log(s, ...five(), 'price', '150', '50', 'old friend', () => { s.g.site = dearer(); s.g.now += 10 * MINUTE; return ''; });
    expect(orders(s).map((r) => r.total)).toEqual([200]);
  });
  test('no price list at all: only "other" works, and it can be saved', () => {
    const s = shop();
    s.g.site = null;
    log(s, '', RED, 'other blue doll', NAME, PHONE, ADDRESS, '500', '89', 'site is down', '');
    expect(texts(s)[1]).toMatch(/cannot be read now/);
    expect(orders(s)[0].total).toBe(589);
  });
  test('the site is down, with a list from before: the window says so', () => {
    const s = shop();
    log(s, ...five(), '');
    s.g.site = null;
    s.g.now += 2 * DAY;
    log(s, ...five(), '');
    expect(summary(s)).toMatch(/last known prices/);
    expect(orders(s)).toHaveLength(2);
  });
});

describe('one order, whatever happens', () => {
  test('a fault at any single call of the save: she presses OK again, and there is one order', () => {
    const upTo = (s) => { const p = probe(s); const at = { from: 0 }; return [p, at]; };
    const count = (() => {
      const s = shop();
      const [p, at] = upTo(s);
      log(s, ...five(), () => { at.from = p.n; return ''; });
      return p.n - at.from;
    })();
    expect(count).toBeGreaterThan(20);
    for (const when of ['before', 'after'])
      for (let k = 1; k <= count; k++) {
        const s = shop();
        const p = probe(s);
        let from = Infinity;
        let isDone = false;
        p.hook = (c) => {
          if (isDone || c.n !== from + k || c.when !== when) return;
          isDone = true;
          if (/\.(tryLock|releaseLock)$/.test(c.name)) s.g.locked = false; // Google lets go of it at the next window
          throw new Error('Google is away');
        };
        s.g.answers = [...five(), () => { from = p.n; return ''; }, '', '', ''];
        try { s.ctx.logOffsiteOrder(); } catch { /* the window itself */ }
        const about = `${when} call ${k}: ${p.calls[from + k - 1]}`;
        if (/^(prompt|Ui|SpreadsheetApp\.getUi)/.test(p.calls[from + k - 1])) {
          // The window itself broke: then she has to know whether the order is there.
          if (/^Nothing was changed/.test(texts(s).at(-1))) expect(orders(s), about).toEqual([]);
          else expect(texts(s).at(-1), about).toMatch(/is saved|could not be seen/);
          continue;
        }
        expect(orders(s), about).toHaveLength(1);
        expect(orders(s)[0].total, about).toBe(269);
        const { ref } = orders(s)[0];
        expect(items(s).filter((i) => i.ref === ref), about).toHaveLength(1);
        expect(texts(s).at(-1), about).toContain(ref);
      }
  }, 60_000);
  test('a busy lock: nothing lost, OK again saves it', () => {
    const s = shop();
    log(s, ...five(), () => { s.g.refuseLock = 1; return ''; }, '');
    expect(texts(s)[6]).toMatch(/^Nothing was saved\. The Sheet is busy/);
    expect(orders(s)).toHaveLength(1);
  });
  test('typed again within a day: it asks, No saves nothing, Yes is one more order', () => {
    const s = shop();
    log(s, ...five(), '');
    const { ref } = orders(s)[0];
    s.g.now += 60 * MINUTE;
    log(s, ...five(), '', 'NO', ...STOP);
    expect(texts(s)[6]).toContain(ref);
    expect(orders(s)).toHaveLength(1);
    log(s, ...five(), '', 'CLOSE', '', 'YES');
    expect(orders(s)).toHaveLength(2);
    s.g.now += 2 * DAY;
    log(s, ...five(), '');
    expect(orders(s)).toHaveLength(3);
  });
  test('the same total from another phone is no reason to ask', () => {
    const s = shop();
    log(s, ...five(), '');
    log(s, ...five(RED, { phone: OTHER_PHONE }), '');
    expect(orders(s)).toHaveLength(2);
  });
  test('a fault before anything was written says so', () => {
    const s = shop();
    const p = probe(s);
    let isArmed = false;
    p.hook = (c) => { if (isArmed && c.when === 'before' && c.name === 'SpreadsheetApp.flush') { isArmed = false; throw new Error('Google is away'); } };
    log(s, ...five(), () => { isArmed = true; return ''; }, '');
    expect(texts(s)[6]).toMatch(/^Nothing was saved: Google did not answer/);
    expect(orders(s)).toHaveLength(1);
  });
  test('the save and then the window break: she never reads "Nothing was changed"', () => {
    const s = shop();
    const p = probe(s);
    let step = 0;
    p.hook = (c) => {
      if (step === 1 && c.when === 'after' && c.name === 'Orders.appendRow') { step = 2; throw new Error('Google is away'); }
      if (step === 2 && c.name !== 'Orders.appendRow' && c.when === 'before' && !/prompt|alert|getUi|releaseLock/i.test(c.name)) throw new Error('Google is away');
      if (step === 2 && /prompt$/.test(c.name)) { step = 3; throw new Error('Google is away'); }
    };
    log(s, ...five(), () => { step = 1; return ''; });
    expect(step).toBe(3);
    expect(orders(s)).toHaveLength(1);
    expect(texts(s).at(-1)).toMatch(/could not be seen whether this order was saved/);
    expect(texts(s).join()).not.toMatch(/Nothing was changed/);
  });
  describe('saved, but Google hid it', () => {
    /** The row is written, and every call after it fails until the next window. */
    const hidden = () => {
      const s = shop();
      const p = probe(s);
      let step = 0;
      p.hook = (c) => {
        if (step === 1 && c.when === 'after' && c.name === 'Orders.appendRow') { step = 2; throw new Error('Google is away'); }
        if (step !== 2 || c.when !== 'before' || /releaseLock/.test(c.name)) return;
        if (/prompt|alert|getUi/i.test(c.name)) step = 3;
        else throw new Error('Google is away');
      };
      return [s, () => { step = 1; return ''; }];
    };
    test('OK again: the same order', () => {
      const [s, press] = hidden();
      const text = log(s, ...five(), press, '');
      expect(texts(s)[6]).toMatch(/not sure whether this order was saved/);
      expect(texts(s)[6]).not.toMatch(/Nothing (is|was) saved/);
      expect(orders(s)).toHaveLength(1);
      expect(text).toContain(`${orders(s)[0].ref} is saved, ₹269`);
    });
    test('changed after that: one order, and she reads that the change is not in it', () => {
      const [s, press] = hidden();
      const text = log(s, ...five(), press, '3', 'Sample Friend', '');
      expect(orders(s).map((r) => r.name)).toEqual([NAME]);
      expect(text).toContain(orders(s)[0].ref);
      expect(text).toMatch(/saved at the first try.*not in it/s);
      expect(texts(s).join()).not.toMatch(/Nothing was saved/);
    });
    test('the first try wrote nothing, and the next one saw that: stopping says that nothing is saved', () => {
      const s = shop();
      log(s, ...five(), '');
      const p = probe(s);
      let isArmed = true;
      p.hook = (c) => { if (isArmed && c.when === 'before' && c.name === 'Orders.appendRow') { isArmed = false; throw new Error('Google is away'); } };
      const text = log(s, ...five(), '', 'YES', '', 'NO', ...STOP);
      expect(isArmed).toBe(false);
      expect(orders(s)).toHaveLength(1);
      expect(text).toMatch(/Stop here\? Nothing is saved then/);
    });
    test('stopped after that: it never says that nothing is saved', () => {
      const [s, press] = hidden();
      const text = log(s, ...five(), press, ...STOP);
      expect(orders(s)).toHaveLength(1);
      expect(texts(s).slice(6).join()).not.toMatch(/Nothing (is|was) saved/);
      expect(text).toMatch(/could not be seen whether this order was saved/);
    });
  });
  test('the customer ordered the same on the site: it asks too', () => {
    const s = shop();
    s.post(example('order.create', 'smallest order').request);
    const total = orders(s)[0].total;
    log(s, ...five(), '', 'NO', ...STOP);
    expect(total).toBe(269);
    expect(orders(s)).toHaveLength(1);
  });
  test('a second window that is left open or closed saves nothing', () => {
    const s = shop();
    log(s, ...five(), () => {
      const mine = s.g.answers;
      s.g.answers = ['', RED, ...STOP];
      s.ctx.logOffsiteOrder();
      s.g.answers = mine;
      return '';
    });
    expect(orders(s)).toHaveLength(1);
  });
  test('sorted while it is saved: the row is whole', () => {
    const s = shop();
    log(s, ...five(), '');
    const done = during(s, 'Orders.appendRow', 'before', () => { const { rows } = s.sheet('Orders'); rows.push(...rows.splice(1).reverse()); });
    log(s, ...five('2 sample rakhi red', { phone: OTHER_PHONE }), '');
    expect(done.yet).toBe(true);
    expect(orders(s).map((r) => r.total).sort()).toEqual([269, 449]);
  });
});

describe('it is hers, and not the public way in', () => {
  test('works while the shop takes no orders, uses up no limit, sends no email', () => {
    const s = shop({ ORDERS_OPEN: 'false', OWNER_EMAIL: OWNER });
    for (let i = 0; i < 5; i++) log(s, ...five(`${i + 1} sample rakhi red`), '');
    expect(orders(s).map((r) => r.check)).toEqual(['', '', '', '', '']);
    expect(s.g.mail).toEqual([]);
    expect(s.ctx.isPast_('order.phone', `+91${PHONE}`)).toBe(false);
  });
  test('a phone that is over the limit of the site is not marked in her own order', () => {
    const s = shop();
    for (let i = 0; i < 60; i++) s.ctx.take_('order.phone', `+91${PHONE}`, 1);
    log(s, ...five(), '');
    expect(orders(s)[0].check).toBe('');
  });
  test('the daily limit of the site does not hold her up, and she does not use it up', () => {
    const s = shop();
    for (let i = 0; i < 300; i++) s.seed('Orders', { ref: `TK-260101-S${i}`, key: `k${i}`, createdAt: new Date(NOON), channel: 'website', status: 'Placed', total: 1 });
    log(s, ...five(), '');
    expect(orders(s)).toHaveLength(301);
    const t = shop();
    for (let i = 0; i < 299; i++) t.seed('Orders', { ref: `TK-260101-S${i}`, key: `k${i}`, createdAt: new Date(NOON), channel: 'website', status: 'Placed', total: 1 });
    log(t, ...five(), '');
    expect(t.ctx.isDayFull_('order.day')).toBe(false);
  });
  test('without a good secret the order is saved, and the window says why there is no link', () => {
    const s = shop({ PAY_TOKEN_SECRET: '' });
    const text = log(s, ...five(), '');
    expect(orders(s)).toHaveLength(1);
    expect(text).toMatch(/is saved, ₹269[\s\S]*No link was made: PAY_TOKEN_SECRET/);
  });
  test('tabs that are not set up: it says so before she types anything', () => {
    const s = shop();
    s.sheet('Orders').rows[0][0] = 'reference';
    expect(log(s)).toMatch(/SETUP/);
  });
  test('R-33: no page of ours, and R-24: no token anywhere but in the window', () => {
    const s = shop();
    const text = log(s, ...five('other <img src=x onerror=alert(1)>'), '500', '89', 'made to order', '');
    const token = /&t=(\S+)/.exec(text)[1];
    expect(s.g.html).toBe(0);
    expect(summary(s)).toContain('<img src=x onerror=alert(1)>');
    expect(JSON.stringify([s.g.sheets.map((t) => t.rows), [...s.g.cache], s.g.toasts, s.g.console, s.g.mail])).not.toContain(token);
  });
});
