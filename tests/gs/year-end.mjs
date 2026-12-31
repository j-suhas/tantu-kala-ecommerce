// The owner's month over the end of a year, and over 29 February (SCRIPT-FIX, tk-test-data): orders of the site, of the
// windows and of requests, then everything the menu can do with them, both jobs each day, a chart tab, tabs of her own,
// sorted and filtered tabs. `book` is a record of its own: no function of the script is asked. At the end of each day every
// cell, every rupee and every email is compared with it. Made-up people only.
import { expect } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { example, HOUR, MINUTE } from './harness.mjs';
import { asKeeper, choose, unzipped, withDrive } from './drive-kit.mjs';
import { DAY, OWNER, shop, start } from './owner-kit.mjs';

const PAID = ['Paid', 'In making', 'Shipped', 'Delivered'];
const india = (t) => new Date(t + 5.5 * HOUR).toISOString();
export const midnight = (day) => Date.parse(`${day}T00:00:00+05:30`);
const dayOf = (t) => india(t).slice(0, 10);
const clock = (t) => india(t).slice(0, 16).replace('T', ' ');
const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';
const plain = (v) => (isDate(v) ? v.getTime() : v);
const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const sums = (goods, discount, delivery, wrap) => ({ itemsSubtotal: goods, discount, delivery, wrapFee: wrap, total: goods - discount + delivery + wrap });
/** Amounts worked out by hand from the example price list: 180, 250 and 799 a piece, 20% off full-price pieces from 500, free from 599. */
const BAGS = [
  { items: [{ slug: 'sample-rakhi-red', qty: 1 }], t: sums(180, 0, 89, 0), typed: ['1 sample rakhi red'], mail: ['- 1 x Sample Rakhi Red'] },
  { items: [{ slug: 'sample-rakhi-red', qty: 2 }], wrap: true, t: sums(360, 0, 89, 30), typed: ['2 sample rakhi red'], mail: ['- 2 x Sample Rakhi Red'] },
  { items: [{ slug: 'sample-keychain', qty: 1, personalisation: { initials: 'AB', colour: 'Sample colour 1' } }], t: sums(250, 0, 89, 0), typed: ['1 keychain', 'AB', '1'], mail: ['- 1 x Sample Keychain', '  Initials: AB; Thread colour: Sample colour 1'] },
  { items: [{ slug: 'sample-combo', qty: 1 }], t: sums(799, 159, 0, 0), typed: ['1 sample-combo'], mail: ['- 1 x Sample Combo'] },
];
const CELLS = ['channel', 'name', 'phone', 'address', 'pincode', 'note', 'giftMessage', 'giftWrap', 'itemsSubtotal', 'discount', 'delivery', 'wrapFee', 'total', 'status', 'statusAt', 'claimedAt', 'paidAt',
  'paymentRef', 'shippedAt', 'deliveredAt', 'quoteValidUntil', 'courier', 'consignment', 'ownerNotes', 'check'];
const FRESH = { note: '', giftMessage: '', giftWrap: false, claimedAt: '', paidAt: '', paymentRef: '', shippedAt: '', deliveredAt: '', quoteValidUntil: '', courier: '', consignment: '', ownerNotes: '', check: '' };

/** The cells of one tab of a backup, as Sheets shows them when the file is opened. */
export function backupRows(s, file, tab) {
  const parts = Object.fromEntries(unzipped(file.bytes));
  const names = [...parts['xl/workbook.xml'].matchAll(/<sheet name="([^"]*)"/g)].map((m) => m[1]);
  const text = (x) => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#13;/g, '\r').replace(/&amp;/g, '&');
  return [...parts[`xl/worksheets/sheet${names.indexOf(tab) + 1}.xml`].matchAll(/<row r="\d+">(.*?)<\/row>/gs)].map(([, row]) => {
    const cells = [];
    for (const [, letters, kind, value] of row.matchAll(/<c r="([A-Z]+)\d+"([^>]*)>(.*?)<\/c>/gs)) {
      const at = [...letters].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
      const raw = value.replace(/<[^>]*>/g, '');
      if (kind.includes('inlineStr')) cells[at] = text(raw);
      else if (kind.includes('t="b"')) cells[at] = raw === '1';
      else if (kind.includes('s="1"')) cells[at] = s.date(Math.round((Number(raw) - 25569) * DAY - 5.5 * HOUR));
      else cells[at] = Number(raw);
    }
    return Array.from(cells, (v) => v ?? '');
  });
}

export function runYearEnd(seed, { from, days, perDay = 7, instants = [], more = {} }) {
  const rnd = random(seed);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const one = (list) => list[int(0, list.length - 1)];
  const START = midnight(from);
  const s = asKeeper(withDrive(shop({ LAST_BACKUP: new Date(START - DAY).toISOString() }, { now: START, ...more })));
  s.g.sheets.splice(1, 0, { name: 'Chart1', rows: [], chart: true });
  s.addSheet('My notes').rows.push(['what', 'when'], ['yarn', s.date(START)], ['=SUM(1)', 12]);
  s.addSheet('Orders 2025').rows.push(['ref', 'total'], ['TK-250101-ZZZZ', 100]);
  const notes = JSON.stringify([s.sheet('My notes').rows, s.sheet('Orders 2025').rows]);
  const tab = (n) => s.sheet(n);
  const col = (n, c) => tab(n).rows[0].indexOf(c);
  const book = new Map(); // key -> order
  const requests = new Map(); // id -> request
  const people = []; // rows of Customers
  const money = { came: 0, back: 0 };
  const saves = []; // what each backup had
  const mails = []; // what must have been sent, in order
  const stats = {};
  const hit = (n) => { stats[n] = (stats[n] ?? 0) + 1; };
  let serial = 0, utr = 700100000000, lastDigest = START - 7 * DAY, queue = [], missing = null;
  const named = new Set();
  const later = (t, what, work) => queue.push({ t, what, work });
  const live = () => [...book.values()];
  const rowNo = (ref) => tab('Orders').rows.findIndex((r) => r[0] === ref) + 1;
  const phoneOf = (person) => String(Number(PHONE) + person);
  const nameOf = (who) => `Buyer ${'ABCDEFGHIJ'[who % 10]}${'abcde'[Math.floor(who / 10)]}`;
  const person = () => int(0, 44);
  const cust = (phone) => people.find((c) => c.phone === phone);
  /** Customers is worked out from the rows that are there: a deleted row counts again only after the next Mark paid of that phone. */
  const recount = (phone) => {
    const all = live().filter((o) => o !== missing && o.phone === phone && PAID.includes(o.status)).sort((a, b) => a.createdAt - b.createdAt);
    const c = cust(phone);
    Object.assign(c, { count: all.length, amount: all.reduce((n, o) => n + o.itemsSubtotal - o.discount, 0), last: all.at(-1)?.createdAt ?? '' });
  };
  const add = (o) => {
    expect(o.ref, 'the day in the reference').toMatch(new RegExp(`^TK-${dayOf(o.createdAt).slice(2).replaceAll('-', '')}-[A-HJ-NP-Z2-9]{4}$`));
    expect(book.has(o.ref)).toBe(false);
    book.set(o.ref, { ...FRESH, status: 'Placed', statusAt: o.createdAt, ...o });
    if (!cust(o.phone)) people.push({ phone: o.phone, name: o.name, first: o.createdAt, count: 0, amount: 0, last: '', channel: o.channel });
    return book.get(o.ref);
  };
  const newest = () => { const { rows } = tab('Orders'); return rows.at(-1)[0]; };

  /* ---------- orders ---------- */
  const site = (who = person(), bag = one(BAGS)) => {
    const now = s.g.now;
    const phone = phoneOf(who);
    const note = rnd() < 0.3 ? one(['=please ring twice', 'दुपारी या 🎁', '<b>PAID</b>']) : '';
    const message = bag.wrap ? 'शुभेच्छा, "Asha" & all' : '';
    const payload = { items: bag.items, customer: { name: nameOf(who), phone, address: `${who} Sample Street, Other City`, pincode: '560001', city: 'Other City' }, clientTotals: bag.t };
    if (note) payload.note = note;
    if (bag.wrap) Object.assign(payload, { giftWrap: true, giftMessage: message });
    const m = { v: 1, action: 'order.create', key: `FAKE-year-key-${String(++serial).padStart(8, '0')}`, buildId: 'b1', hp: '', payload };
    const { ok, data, error } = s.post(m);
    expect(ok, JSON.stringify(error)).toBe(true);
    expect(data.total).toBe(bag.t.total);
    const o = add({ ref: data.ref, createdAt: now, channel: 'website', name: nameOf(who), phone: `+91${phone}`, address: payload.customer.address, pincode: '560001', note, giftMessage: message, giftWrap: Boolean(bag.wrap), ...bag.t });
    o.items = bag.items.map((i) => [i.slug, i.qty, i.personalisation ? 'Initials: AB; Thread colour: Sample colour 1' : '']);
    const t = bag.t;
    mails.push([`New order ${o.ref}, ₹${t.total}`, [
      `New order ${o.ref}`, '', 'Pieces', ...bag.mail, '', `Price of the pieces: ₹${t.itemsSubtotal}`, `Discount: ₹${t.discount}`, `Delivery: ₹${t.delivery}`, `Gift wrap: ₹${t.wrapFee}`, `Total: ₹${t.total}`, '', 'City: Other City',
      ...(message ? ['There is a gift message.'] : []), ...(note ? ['There is a note.'] : []), '', 'Name, phone and address are in the Sheet:', 'https://sheet.example/fake-test-sheet-id', '', 'Look for the payment in your UPI app before you start.',
    ].join('\n')]);
    hit('site');
    if (rnd() < 0.2) { expect(s.post(m).data).toMatchObject({ ref: o.ref, total: o.total }); hit('sent twice'); }
    if (rnd() < 0.65) later(now + int(3, 90 * 60) * MINUTE, 'I have paid', () => {
      if (!book.has(o.ref) || missing?.ref === o.ref) return;
      if (o.status === 'Placed') Object.assign(o, { status: 'Payment claimed', statusAt: s.g.now, claimedAt: s.g.now });
      else if (['Expired', 'Cancelled'].includes(o.status) && (o.claimedAt === '' || o.claimedAt < o.statusAt)) { o.claimedAt = s.g.now; hit('late claim'); }
      expect(s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: o.ref, claimToken: data.claimToken } }).data).toEqual({ status: o.status });
      hit('claims');
    });
    return o;
  };
  /** Log off-site order, by the price list or at a price of her own. */
  const offsite = (who = person(), at = () => {}) => {
    const phone = phoneOf(who);
    const place = int(1, 3);
    const channel = ['whatsapp', 'instagram', 'in-person'][place - 1];
    const name = nameOf(who);
    const own = rnd() < 0.5;
    const isTaken = own && rnd() < 0.4;
    const bag = one(BAGS);
    const address = isTaken ? '' : `${who} Sample Street, Other City`;
    const goods = int(1, 90) * 25;
    const delivery = isTaken ? 0 : one([0, 60, 89]);
    const t = own ? sums(goods, 0, delivery, 0) : bag.t;
    const count = int(1, 4);
    const customer = [name, `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`, isTaken ? '' : `${address} - 560001`];
    const answers = own
      ? [String(place), `other ${count} blue crochet dolls`, ...customer, `₹${goods.toLocaleString('en-IN')}`, isTaken ? '' : String(delivery), isTaken ? '' : 'made for a friend']
      : [String(place), ...bag.typed, ...customer, ...(bag.wrap ? ['6', 'wrap; message For you; note At the gate'] : [])];
    const twin = live().find((o) => o.phone === `+91${phone}` && o.total === t.total && o.createdAt > s.g.now - DAY);
    const isNo = twin && rnd() < 0.5;
    answers.push(() => { at(); return ''; }, ...(twin ? [isNo ? 'NO' : 'YES'] : []), ...(isNo ? [null, 'YES'] : []));
    const before = tab('Orders').rows.length;
    const last = start(s, 'logOffsiteOrder', null, ...answers);
    expect(s.g.answers, 'answers nobody asked for').toEqual([]);
    expect(s.g.dialogs.filter((d) => /Is this one more order\?/.test(d.text)), 'asked about a twin').toHaveLength(twin ? 1 : 0);
    if (twin) hit(isNo ? 'twin, No' : 'twin, Yes');
    if (isNo) { expect(tab('Orders').rows).toHaveLength(before); return null; }
    const now = s.g.now;
    const o = add({ ref: newest(), createdAt: now, channel, name, phone: `+91${phone}`, address, pincode: isTaken ? '' : '560001', ...t });
    expect(last).toContain(`${o.ref} is saved, ₹${t.total}`);
    if (own) {
      Object.assign(o, { quoteValidUntil: dayOf(now + 10 * DAY), ownerNotes: `Own price: ${isTaken ? 'taken along' : 'made for a friend'}`, items: [['quote', 1, '']], text: `${count} blue crochet dolls` });
      expect(last).toContain(o.quoteValidUntil);
      hit('own price');
    } else {
      o.items = bag.items.map((i) => [i.slug, i.qty, i.personalisation ? 'Initials: AB; Thread colour: Sample colour 1' : '']);
      if (bag.wrap) Object.assign(o, { giftWrap: true, giftMessage: 'For you', note: 'At the gate' });
      hit('off-site by the list');
    }
    if (rnd() < 0.4) markPaid(o);
    return o;
  };
  /* ---------- requests and quotes ---------- */
  const ask = (who = person()) => {
    const m = structuredClone(example('request.create', 'custom piece with two photos').request);
    m.key = `FAKE-year-req-${String(++serial).padStart(8, '0')}`;
    m.payload.photoCount = 0;
    m.payload.contact = { name: nameOf(who), phone: phoneOf(who) };
    const { data } = s.post(m);
    const r = { id: data.requestId, phone: `+91${phoneOf(who)}`, name: nameOf(who), status: 'New', orderRef: '', createdAt: s.g.now, n: 0 };
    expect(r.id.slice(3, 9)).toBe(dayOf(s.g.now).slice(2).replaceAll('-', ''));
    requests.set(r.id, r);
    mails.push([`New request ${r.id}, custom`, null]);
    hit('requests');
    later(s.g.now + int(1, 60) * HOUR, 'quote', () => quote(r));
    return r;
  };
  const quote = (r, price, at = () => {}) => {
    if (r.phone === '' || !['New', 'Quoted', 'Expired'].includes(r.status)) return;
    const old = [...live()].reverse().find((o) => o.request === r.id && o.status !== 'Cancelled');
    if (old && !['Placed', 'Expired'].includes(old.status)) return;
    if (old && old.ref === missing?.ref) return;
    const [goods, delivery] = price ?? [int(4, 40) * 50, one([0, 89])];
    const isSame = old && old.itemsSubtotal === goods && old.delivery === delivery;
    s.g.active = { tab: 'Requests', row: tab('Requests').rows.findIndex((x) => x[0] === r.id) + 1 };
    const last = start(s, 'quoteRequest', null, String(goods), String(delivery), () => { at(); return 'YES'; });
    const now = s.g.now;
    const day = dayOf(now + 10 * DAY);
    if (isSame) {
      if (old.status !== 'Placed') Object.assign(old, { status: 'Placed', statusAt: now });
      old.quoteValidUntil = day;
      expect(last).toContain(`${old.ref} stays at ₹${old.total} and can be paid until ${day}`);
      hit('quoted again, same price');
    } else {
      if (old) { Object.assign(old, { status: 'Cancelled', statusAt: now }); hit('quoted again, new price'); }
      r.n++;
      const o = add({ ref: newest(), createdAt: now, channel: 'website', name: r.name, phone: r.phone, address: '', pincode: '', ...sums(goods, 0, delivery, 0), quoteValidUntil: day });
      Object.assign(o, { request: r.id, ownerNotes: `Own price: quote ${r.n} for ${r.id}${old ? `, in place of ${old.ref}` : ''}`, items: [['quote', 1, '']], text: 'Sample description of a piece.' });
      r.orderRef = o.ref;
      expect(last).toContain(`${o.ref} is saved, ₹${o.total}. It can be paid until ${day}.`);
      hit('quotes');
      if (rnd() < 0.45) later(now + int(2, 200) * HOUR, 'quote paid', () => book.get(o.ref) === o && ['Placed', 'Expired'].includes(o.status) && markPaid(o));
      else if (rnd() < 0.3) later(now + int(2, 60) * HOUR, 'quote cancelled', () => o.status === 'Placed' && byHand(o, 'Cancelled') && hit('quote cancelled by hand'));
    }
    r.status = 'Quoted';
    if (rnd() < 0.35) later(now + int(20, 300) * HOUR, 'quote again', () => quote(r, rnd() < 0.5 ? [goods, delivery] : undefined));
  };
  /* ---------- the menu and her hand ---------- */
  const byHand = (o, status) => {
    if (missing?.ref === o.ref || o.status === status) return false;
    s.edit('Orders', rowNo(o.ref), 'status', [[status]]);
    Object.assign(o, { status, statusAt: s.g.now });
    const own = { Paid: 'paidAt', Shipped: 'shippedAt', Delivered: 'deliveredAt' }[status];
    if (own && o[own] === '') o[own] = s.g.now;
    return true;
  };
  const markPaid = (o) => {
    if (missing?.ref === o.ref || o.phone === '') return;
    const number = rnd() < 0.85 ? String(++utr) : 'cash';
    expect(start(s, 'markPaid', o.ref, number)).toMatch(new RegExp(`^${o.ref} is Paid\\.`));
    expect(s.g.dialogs[0].text).toContain(`Total: ₹${o.total}\n`);
    Object.assign(o, { status: 'Paid', statusAt: s.g.now, paidAt: s.g.now, paymentRef: number });
    money.came += o.total;
    if (!cust(o.phone)) people.push({ phone: o.phone, name: o.name, first: o.createdAt, channel: o.channel });
    recount(o.phone);
    const r = [...requests.values()].find((x) => x.orderRef === o.ref);
    if (r) r.status = 'Accepted';
    hit('paid');
    if (rnd() < 0.1) later(s.g.now + int(1, 40) * HOUR, 'refund', () => {
      if (!PAID.includes(o.status) || !byHand(o, 'Cancelled')) return;
      money.back += o.total;
      hit('refunds');
    });
    later(s.g.now + int(5, 80) * HOUR, 'ship', () => {
      if (o.status !== 'Paid' || missing?.ref === o.ref) return;
      if (rnd() < 0.4) { byHand(o, 'In making'); s.g.now += MINUTE; }
      const parcel = `EM${String(++serial).padStart(9, '0')}IN`;
      expect(start(s, 'markShipped', o.ref, ...(o.address === '' ? ['YES'] : []), '', parcel)).toMatch(new RegExp(`^${o.ref} is Shipped\\.`));
      Object.assign(o, { status: 'Shipped', statusAt: s.g.now, shippedAt: s.g.now, courier: 'India Post Speed Post', consignment: o.phone === '' ? '' : parcel });
      if (o.phone === '') o.consignment = parcel;
      hit('shipped');
      if (rnd() < 0.8) later(s.g.now + int(40, 120) * HOUR, 'delivered', () => o.status === 'Shipped' && byHand(o, 'Delivered') && hit('delivered'));
    });
  };
  const evening = () => {
    for (const o of live()) {
      if (missing?.ref === o.ref || o.phone === '') continue;
      if (o.status === 'Payment claimed' && rnd() < 0.7) { if (rnd() < 0.85) markPaid(o); else byHand(o, one(['Placed', 'Cancelled'])); }
      else if (['Expired', 'Cancelled'].includes(o.status) && o.claimedAt !== '' && o.claimedAt >= o.statusAt && o.paymentRef === '' && rnd() < 0.5) { markPaid(o); hit('late payment'); }
      else if (o.status === 'Placed' && o.paymentRef === '' && rnd() < 0.03) { byHand(o, 'Cancelled'); hit('cancelled by hand'); }
      else if (o.status === 'Expired' && o.paymentRef === '' && o.quoteValidUntil === '' && rnd() < 0.02) { byHand(o, 'Placed'); hit('open again'); }
    }
  };
  const erase = () => {
    const phones = [...new Set(live().map((o) => o.phone))].filter((p) => p !== '' && missing?.phone !== p);
    const phone = one(phones);
    const mine = live().filter((o) => o.phone === phone);
    const asked = [...requests.values()].filter((r) => r.phone === phone);
    const isRunning = (o) => ['Paid', 'In making', 'Shipped', 'Payment claimed'].includes(o.status) || (o.status === 'Placed' && o.paymentRef !== '') || (['Expired', 'Cancelled'].includes(o.status) && o.claimedAt !== '' && !(o.claimedAt < o.statusAt));
    const running = mine.some(isRunning);
    const last = choose(s, 'eraseCustomer', phone.slice(3), `0${phone.slice(3)}`, ...(running ? ['YES'] : []));
    expect(s.g.answers).toEqual([]);
    const words = [`${mine.length} order${mine.length === 1 ? '' : 's'}`, ...(asked.length ? [`${asked.length} request${asked.length === 1 ? '' : 's'}`] : []), '1 row in Customers'];
    expect(last.split('\n')[0]).toBe(`Erased: ${words.slice(0, -1).join(', ')} and ${words.at(-1)}.`);
    for (const o of mine) {
      if (o.status === 'Placed' && o.paymentRef === '') Object.assign(o, { status: 'Cancelled', statusAt: s.g.now });
      Object.assign(o, { name: '', phone: '', address: '', pincode: '', note: '', giftMessage: '', consignment: '', ownerNotes: '', items: o.items.map(([a, b]) => [a, b, '']), text: o.text && '' });
    }
    for (const r of asked) Object.assign(r, { phone: '', name: '', status: ['New', 'Quoted'].includes(r.status) ? 'Declined' : r.status });
    Object.assign(cust(phone), { phone: '', name: '' });
    expect(JSON.stringify(s.g.sheets.filter((t) => t.name !== 'Log').map((t) => t.rows))).not.toContain(phone.slice(3));
    hit('erased');
  };
  const sort = () => {
    const name = one(['Orders', 'Orders', 'OrderItems', 'Customers', 'Requests']);
    const c = int(0, tab(name).rows[0].length - 1);
    const down = rnd() < 0.5;
    const text = (r) => (isDate(r[c]) ? r[c].toISOString() : String(r[c] ?? ''));
    const [head, ...rest] = tab(name).rows;
    rest.sort((a, b) => (text(a) === '') - (text(b) === '') || (down ? -1 : 1) * (text(a) < text(b) ? -1 : text(a) > text(b) ? 1 : 0));
    tab(name).rows = [head, ...rest];
    tab(name).filteredOut = rnd() < 0.5 ? Array.from({ length: rest.length }, (_, i) => i + 2).filter((i) => i % 3) : [];
    hit('sorted');
  };
  const lastFile = () => s.g.drive.filter((f) => f.bytes && f.name.endsWith('.xlsx')).at(-1);
  const backUp = (work) => {
    const count = s.g.drive.filter((f) => f.bytes).length;
    const got = work();
    if (s.g.drive.filter((f) => f.bytes).length === count) return got;
    const file = lastFile();
    expect(file.name).toBe(`Tantu Kala backup (test) ${clock(s.g.now).replace(':', '')}.xlsx`);
    for (const name of ['Orders', 'OrderItems', 'Customers', 'Requests', 'My notes']) {
      const cut = (rows) => rows.map((r) => { const x = Array.from(r, (v) => plain(v ?? '')); while (x.length && x.at(-1) === '') x.pop(); return x; });
      expect(cut(backupRows(s, file, name)), `${name} in ${file.name}`).toEqual(cut(tab(name).rows));
    }
    saves.push({ day: dayOf(s.g.now), refs: live().filter((o) => o.ref !== missing?.ref).map((o) => o.ref), file });
    hit('backups');
    return got;
  };
  /** A row deleted by mistake, and got back the next day from the last backup, as the README says. Only one that did not change since. */
  const deleteOne = () => {
    if (saves.length === 0 || missing) return;
    const known = saves.at(-1).refs;
    const o = live().find((x) => known.includes(x.ref) && ['Delivered', 'Cancelled'].includes(x.status) && Math.max(x.statusAt, x.claimedAt || 0) < midnight(saves.at(-1).day) && x.phone !== '');
    if (!o) return;
    missing = o;
    tab('Orders').rows.splice(rowNo(o.ref) - 1, 1);
    tab('OrderItems').rows = tab('OrderItems').rows.filter((r) => r[0] !== o.ref);
    hit('deleted');
    later(s.g.now + 26 * HOUR, 'got back from the backup', () => {
      const { file } = saves.filter((x) => x.refs.includes(o.ref)).at(-1);
      for (const name of ['Orders', 'OrderItems']) tab(name).rows.push(...backupRows(s, file, name).filter((r) => r[0] === o.ref));
      missing = null;
      hit('got back');
    });
  };
  /* ---------- the jobs ---------- */
  const run = (name) => { try { s.ctx[name](); return ''; } catch (err) { return err.message; } };
  const daily = () => {
    const t = s.g.now;
    const here = () => live().filter((o) => o !== missing);
    for (const o of here()) {
      if (o.status !== 'Placed' || o.paymentRef !== '') continue;
      if (o.quoteValidUntil !== '' ? dayOf(t) > o.quoteValidUntil : t - o.statusAt > 72 * HOUR) { Object.assign(o, { status: 'Expired', statusAt: t }); hit(o.quoteValidUntil ? 'quote expired' : 'expired'); }
    }
    for (const r of requests.values()) {
      const o = r.status === 'Quoted' && here().find((x) => x.ref === r.orderRef);
      if (o?.status === 'Expired') r.status = 'Expired';
      if (o?.status === 'Cancelled') { r.status = 'Declined'; hit('request declined'); }
    }
    for (const o of here()) if (o.status === 'Cancelled' && o.phone !== '' && cust(o.phone)) recount(o.phone);
    const line = (o) => `${o.ref}, ₹${o.total}, ${o.status}`;
    const isLate = (o) => ['Expired', 'Cancelled'].includes(o.status) && o.claimedAt !== '' && !(o.claimedAt < o.statusAt) && (o.claimedAt > t - 7 * DAY || o.claimedAt > lastDigest);
    const since = (o) => `${line(o)}, since ${clock(o.claimedAt)}`;
    const isOpen = (o) => o.status === 'Placed' && o.paymentRef === '';
    const asked = (o) => (o.phone === '' ? undefined : requests.get(o.request)); // after an erase nothing joins them
    const isDeclined = (o) => asked(o)?.status === 'Declined';
    const gone = missing ? [`In the backup of ${saves.filter((x) => x.refs.includes(missing.ref)).at(-1).day} and gone now: ${missing.ref}`] : [];
    if (missing && here().length < saves.at(-1).refs.length) gone.push(`${here().length} now, ${saves.at(-1).refs.length} before`);
    const lists = {
      'Says they paid, but the order was closed': here().filter(isLate).map((o) => since(o) + (o.paymentRef === '' ? '' : '. A payment is noted in its row already: if you sent it back, do not send it again')),
      'Payment claimed, not checked yet': here().filter((o) => o.status === 'Payment claimed').map(since),
      'Declined, but the customer can still pay': here().filter((o) => (isOpen(o) || o.status === 'Payment claimed') && isDeclined(o)).map((o) => `${line(o)}, made from ${o.request}${o.status === 'Placed' ? '' : '. The customer says it is paid: look in your UPI app before you cancel'}`),
      'Paid, but there is no address': here().filter((o) => ['Paid', 'In making'].includes(o.status) && asked(o) && o.address === '').map(line),
      'New orders since the last list': here().filter((o) => !named.has(o.ref)).map(line),
      'Not paid yet': here().filter((o) => isOpen(o) && o.quoteValidUntil === '' && o.statusAt + DAY <= t && o.statusAt + DAY > lastDigest).map((o) => `${line(o)}, ordered ${clock(o.createdAt)}${o.statusAt - o.createdAt > HOUR ? `, open again since ${clock(o.statusAt)}` : ''}`),
      'Closed since the last list': here().filter((o) => o.status === 'Expired' && o.paymentRef === '' && o.statusAt > lastDigest && !isLate(o)).map((o) => `${line(o)}, ordered ${clock(o.createdAt)}`),
      'Quotes that end soon and are not paid': here().filter((o) => isOpen(o) && !isDeclined(o) && [dayOf(t), dayOf(t + DAY)].includes(o.quoteValidUntil)).map((o) => line(o) + (o.quoteValidUntil === dayOf(t) ? ', today is its last day' : `, its last day is ${o.quoteValidUntil}`)),
      'Requests without an answer': [...requests.values()].filter((r) => r.status === 'New').map((r) => `${r.id}, custom, ${clock(r.createdAt)}`),
      'Orders are gone': gone,
    };
    const count = s.g.mail.length;
    expect(run('dailyJob')).toBe('');
    const sent = s.g.mail.slice(count);
    const wanted = Object.entries(lists).filter(([, l]) => l.length > 0);
    expect(sent).toHaveLength(wanted.length > 0 ? 1 : 0);
    if (sent.length === 0) return;
    expect(sent[0].slice(0, 2)).toEqual([OWNER, `Tantu Kala, daily list of ${dayOf(t)}`]);
    const parts = sent[0][2].split('\n\n');
    expect(parts.pop()).toBe('Names, phones and addresses are in the Sheet:\nhttps://sheet.example/fake-test-sheet-id');
    const got = parts.map((p) => { const [title, ...rest] = p.split('\n'); return [title.replace(/[.,?] .*$| \(\d+\)$/, ''), Number(/\((\d+)\)$/.exec(title)[1]), rest.map((x) => x.slice(2)).sort()]; });
    expect(got, `the email of ${clock(t)}, seed ${seed}`).toEqual(wanted.map(([title, l]) => [title.replace(/, .*$/, ''), l.length, [...l].sort()]));
    mails.push([sent[0][1], null]);
    for (const o of here()) named.add(o.ref);
    lastDigest = t;
    hit('morning emails');
  };
  const nightly = () => {
    const count = s.g.mail.length;
    backUp(() => expect(run('nightlyJob')).toBe(''));
    expect(s.g.mail.slice(count).map((m) => m[2]), 'the night finds nothing wrong').toEqual([]);
  };
  /* ---------- the end of the day ---------- */
  const compare = (when) => {
    const about = `${when}, ${clock(s.g.now)}, seed ${seed}`;
    const rows = s.rows('Orders');
    const here = live().filter((o) => o !== missing);
    expect(rows.map((r) => r.ref).sort(), about).toEqual(here.map((o) => o.ref).sort());
    for (const r of rows) {
      const o = book.get(r.ref);
      const is = Object.fromEntries(CELLS.map((c) => [c, c === 'quoteValidUntil' && isDate(r[c]) ? dayOf(+r[c]) : plain(r[c])]));
      expect(is, `${r.ref}, ${about}`).toEqual(Object.fromEntries(CELLS.map((c) => [c, o[c]])));
      expect(plain(r.createdAt), about).toBe(o.createdAt);
    }
    const items = (list) => list.map((x) => JSON.stringify(x)).sort();
    expect(items(s.rows('OrderItems').map((i) => [i.ref, i.slug, i.qty, i.personalisation])), about).toEqual(items(here.flatMap((o) => o.items.map((i) => [o.ref, ...i]))));
    for (const o of here.filter((x) => x.text !== undefined)) expect(s.rows('OrderItems').find((i) => i.ref === o.ref), about).toMatchObject({ name: o.text, lineTotal: o.itemsSubtotal });
    expect(items(s.rows('Customers').map((c) => [c.phone, c.name, plain(c.firstOrderAt), c.paidOrders, c.netRevenue, plain(c.lastOrderAt), c.channelFirst])), about)
      .toEqual(items(people.map((c) => [c.phone, c.name, c.first, c.count, c.amount, c.last, c.channel])));
    expect(items(s.rows('Requests').map((r) => [r.id, r.status, r.orderRef, r.name, r.phone])), about).toEqual(items([...requests.values()].map((r) => [r.id, r.status, r.orderRef, r.name, r.phone])));
    // Every rupee: what came less what went back is what stands on the orders that are paid.
    const paid = rows.filter((r) => PAID.includes(r.status)).reduce((n, r) => n + r.total, 0) + (missing && PAID.includes(missing.status) ? missing.total : 0);
    expect(paid, about).toBe(money.came - money.back);
    expect(s.g.mail.map((m) => m[1]), about).toEqual(mails.map((m) => m[0]));
    for (const [i, [, text]] of mails.entries()) if (text) expect(s.g.mail[i][2], about).toBe(text);
    expect(JSON.stringify([tab('My notes').rows, tab('Orders 2025').rows]), 'her own tabs').toBe(notes);
    hit('days compared');
  };

  for (let d = 0; d < days; d++) {
    const at = (h, m = 0) => START + d * DAY + h * HOUR + m * MINUTE;
    later(at(0), 'midnight', () => { s.g.quota = 100; });
    for (let i = int(perDay - 3, perDay + 1); i > 0; i--) later(at(0, int(2, 1430)) + int(0, 59_999), 'order', () => site());
    for (let i = int(1, 3); i > 0; i--) later(at(int(9, 22), int(0, 59)) + 321, 'off-site', () => offsite());
    if (rnd() < 0.6) later(at(int(8, 22), int(0, 59)) + 77, 'request', () => ask());
    later(at(9, int(0, 29)), 'daily job', daily);
    later(at(20, int(0, 50)), 'evening', evening);
    later(at(int(10, 22), int(0, 59)), 'sort', sort);
    if (d > 6 && rnd() < 0.25) later(at(21, 55), 'erase', erase);
    if (rnd() < 0.15) later(at(int(10, 19), int(0, 59)), 'back up now', () => backUp(() => expect(choose(s, 'backUpNow')).toMatch(/^The backup is made and checked/)));
    if (rnd() < 0.35) later(at(12, 30), 'deletes a row', deleteOne);
    later(at(23, int(15, 45)), 'nightly job', nightly);
    later(at(23, 58), 'end of the day', () => compare('at the end of the day'));
  }
  for (const [t, kind] of instants) later(t, `at ${new Date(t).toISOString()}`, () => {
    if (kind === 'site') site();
    if (kind === 'offsite') offsite();
    if (kind === 'ask') ask();
    // Open before midnight, saved after it: the row is of the new day.
    if (kind === 'offsite over midnight') offsite(int(0, 44), () => { s.g.now += 20_000; });
    if (kind === 'quote over midnight') { const r = ask(); s.g.now += 1000; quote(r, [1500, 89], () => { s.g.now += 20_000; }); }
    hit(`instant ${kind}`);
  });
  const end = START + days * DAY;
  let now = START;
  while (queue.length) {
    const next = queue.reduce((a, b) => (b.t < a.t ? b : a));
    queue.splice(queue.indexOf(next), 1);
    if (next.t >= end) continue;
    now = s.g.now = Math.max(next.t, now); // a window that was open for some seconds holds up the next thing
    try { next.work(); } catch (err) { err.message = `[${next.what}, ${clock(next.t)}, seed ${seed}] ${err.message}`; throw err; }
    now = s.g.now;
  }
  compare('at the very end');
  expect(s.rows('Log').filter((l) => l.error && l.action !== 'erase')).toEqual([]);
  return { s, stats, orders: book.size };
}
