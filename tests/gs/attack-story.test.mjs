// Attack on the owner tools together (MIG-1, ROB-1): one long story with a record of its own.
// The old Sheet is written by the old path of Code.gs and then edited "by hand". The record below is built from
// what was typed in, with its own status table (copied from the guide) and never with a function of the script.
import { expect, test } from 'vitest';
import { load, PHONE } from '../contracts/load.mjs';
import { createScript, example, HOUR, SETUP } from './harness.mjs';
import { formula, HEAD, oldTab, phoneOf, refOf, run, shopWith } from './old-kit.mjs';
import { asKeeper, unzipped } from './drive-kit.mjs';

const DAY = 24 * HOUR;
const START = Date.parse('2026-01-10T06:30:00.000Z'); // the day of the switch, noon in India
const PAID = ['Paid', 'In making', 'Shipped', 'Delivered'];
const two = (i) => String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));

/* ------------------------------ People ------------------------------ */

const person = (i) => ({
  i,
  phone: String(phoneOf(i)).slice(2),
  name: `Zna${two(i)} Kumar`,
  address: `${i} Quarnby${two(i)} Lane, Kothrud`,
  note: `mirthle${two(i)} please`,
});
const people = Array.from({ length: 80 }, (_, i) => person(i));
people[26].phone = people[25].phone; // one family, one phone, two names
const tokens = (p) => [p.name.split(' ')[0], p.address.split(' ')[1], p.note.split(' ')[0]];

/* ------------------------------ The old shop ------------------------------ */

const PIECES = [['Quill Rakhi', 180], ['Loom Keychain', 140], ['Petal Bouquet', 349], ['Knot Hanger', 75]];

function oldShop() {
  const s = createScript({ props: { ...SETUP, SITE_URL: '' }, now: START });
  // harness.formatDate does not know the pattern of istStamp_, so it is done here as Google does it.
  s.ctx.Utilities.formatDate = (d) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h12' })
      .formatToParts(d).map((x) => [x.type, x.value]));
    const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(p.month) - 1];
    return `${p.day} ${month} ${p.year}, ${p.hour === '00' ? '12' : p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
  };
  return s;
}

const SPELL = [
  (d) => `+91 ${d.slice(0, 5)} ${d.slice(5)}`,
  (d) => d,
  (d) => `+91${d}`,
  (d) => `91${d}`,
  (d) => `+91-${d.slice(0, 5)}-${d.slice(5)}`,
  (d) => `${d.slice(0, 5)} ${d.slice(5)}`,
];

/** Sends one order through the old script and gives what was typed, as the record. */
function placeOld(shop, k, p, at) {
  const lines = Array.from({ length: 1 + (k % 3) }, (_, n) => {
    const [name, price] = PIECES[(k + n) % PIECES.length];
    return { name, price, qty: 1 + ((k + n) % 2), slug: `made-up-${n}` };
  });
  const sub = lines.reduce((all, l) => all + l.price * l.qty, 0);
  const disc = sub >= 500 ? Math.floor(sub / 5) : 0;
  const del = sub >= 599 ? 0 : 89;
  const total = sub - disc + del;
  const ref = refOf(k + 1);
  const message = {
    ref, createdAt: new Date(at).toISOString(), items: lines, itemCount: lines.reduce((a, l) => a + l.qty, 0), subtotal: sub,
    payable: total, shipping: del,
    customer: { name: p.name, phone: SPELL[k % SPELL.length](p.phone), address: p.address, city: 'Pune', state: 'Maharashtra', pincode: '411038', note: p.note },
  };
  if (disc) message.coupon = { percentOff: 20, discount: disc };
  expect(shop.post(message), `old script, order ${k}`).toEqual({ ok: true });
  return {
    k, ref, who: p, phone: p.phone, at, sub, disc, del, total, lines: lines.map((l) => [l.name, l.qty, l.qty * l.price]),
    name: p.name, address: `${p.address}, Pune, Maharashtra`, note: p.note, status: 'Placed', paymentRef: '', out: '', legacy: true,
  };
}

const rowsOf = (shop) => {
  const [head, ...rows] = shop.sheet('Orders').rows;
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
};

/* ------------------------------ Hand edits ------------------------------ */

// From the table "Status words" of the guide, typed by hand here.
const HAND = [
  ['NEW', 'Placed'], ['NEW', 'Placed'], ['CLAIMED PAID', 'Payment claimed'], ['verified', 'Paid'], ['Paid', 'Paid'], ['in making', 'In making'],
  ['shipped', 'Shipped'], ['Dispatched', 'Shipped'], ['delivered', 'Delivered'], ['DELIVERED', 'Delivered'], ['cancelled', 'Cancelled'], ['expired', 'Expired'],
  ['', 'Placed'], [' Delivered ', 'Delivered'],
];
const WIDE = [...HEAD, 'Courier note', 'Follow up'];

function handEdit(s, rows, record) {
  rows.forEach((row, k) => {
    const r = record[k];
    const [word, status] = HAND[k % HAND.length];
    Object.assign(row, { Status: word });
    r.status = status;
    const d = r.who.phone;
    if (k % 9 === 2) row.Phone = `0091 ${d}`;
    if (k % 9 === 4) row.Phone = `(+91) ${d.slice(0, 5)} ${d.slice(5)}`;
    if (k % 9 === 6) row.Phone = `0${d}`;
    if (k % 11 === 3) row.Timestamp = s.date(new Date(r.at).toISOString());
    if (k % 13 === 5) row.Timestamp = new Date(r.at + 5.5 * HOUR).toISOString().slice(0, 16).replace('T', ' ');
    if (k % 6 === 0) row['Courier note'] = `sent by hand ${k}`;
    if (k === 8) row['Follow up'] = formula('=1+1', 2);
    if (k === 41) row.Timestamp = `${row.Timestamp} (server time)`;
    if (k === 22) row['Order Ref'] = r.ref.toLowerCase();
    if (k === 23) row['Order Ref'] = `#${r.ref}`;
    if (k === 70) { row.Items = 'two rakhis and a keychain'; r.lines = [['two rakhis and a keychain', row['Item Count'], r.sub]]; }
    if (k === 30 || k === 90) Object.assign(row, { 'Match?': 'MISMATCH', 'Verified Total': r.total + 10 });
    // Rows that must stay out.
    if (k === 17 || k === 58) { row.Phone = `${d} / ${people[70].phone}`; r.out = 'phone'; }
    if (k === 24) { row['Order Ref'] = ''; r.out = 'ref'; }
    if (k === 40) { row.Timestamp = '31/08/2025'; r.out = 'time'; }
    if (k === 50) { row['To Pay (client)'] = formula(`=${r.total}`, r.total); r.out = 'formula'; }
    if (k === 60) { row.Status = 'packed'; r.out = 'status'; }
  });
}
const shuffled = (list, step) => {
  let j = step;
  while (gcd(j, list.length) !== 1) j++;
  return list.map((_, i) => list[(i * j) % list.length]);
};
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/* ------------------------------ The record ------------------------------ */

function newBook() {
  return { orders: [], customers: [], erased: new Set() };
}
const hasCustomer = (book, phone) => book.customers.some((c) => c.phone === phone);
const wantCustomer = (book, phone) => { if (!hasCustomer(book, phone)) book.customers.push({ phone }); };
const sum = (list, of) => list.reduce((all, x) => all + of(x), 0);

/* ------------------------------ What can be seen of a person ------------------------------ */

const phoneIn = (digits) => new RegExp(`${digits.split('').join('[\\s()+-]*')}`);
const textOf = (v) => (Object.prototype.toString.call(v) === '[object Date]' ? '' : String(v));
/** Every place outside the tab "Old orders" that holds a name, address, note or phone of these people. */
function traces(s, who, mailFrom = 0) {
  const words = who.flatMap(tokens);
  const found = [];
  const look = (place, value) => {
    const text = textOf(value);
    for (const w of words) if (text.includes(w)) found.push(`${place}: ${w}`);
    for (const p of new Set(who.map((x) => x.phone))) if (phoneIn(p).test(text)) found.push(`${place}: phone`);
  };
  for (const t of s.g.sheets) {
    if (t.name === 'Old orders') continue;
    t.rows.forEach((r, i) => r.forEach((v) => look(`${t.name} row ${i + 1}`, v)));
  }
  for (const [k, v] of Object.entries(s.g.props)) look(`property ${k}`, v);
  s.g.mail.slice(mailFrom).forEach((m, i) => look(`mail ${i}`, m.join('\n')));
  s.g.console.forEach((line) => look('console', line));
  s.g.drive.forEach((f) => look('drive name', f.name));
  return found;
}
const backupText = (file) => unzipped(file.bytes).map(([, text]) => text).join('\n');

/* ------------------------------ The story ------------------------------ */

test('150 old orders, the switch, 70 days, 10 customers erased: every order, sum, customer and row count matches an own record', () => {
  const shop = oldShop();
  const book = newBook();
  const first = Date.parse('2025-08-01T04:00:00.000Z');
  const oldRecord = Array.from({ length: 150 }, (_, k) => placeOld(shop, k, people[(k * 7) % 55], first + k * 23 * HOUR));
  const oldRows = rowsOf(shop);
  expect(oldRows).toHaveLength(150);

  const s = asKeeper(shopWith([], { REQUESTS_OPEN: 'true' }, WIDE));
  handEdit(s, oldRows, oldRecord);
  const sheetRows = [...oldRows, { ...oldRows[10] }, { ...oldRows[100] }];
  oldTab(s, [...shuffled(sheetRows, 37), {}], WIDE);
  s.sheet('Old orders').rows.splice(70, 0, Array(WIDE.length).fill(''));

  const good = oldRecord.filter((r) => !r.out);
  const bad = oldRecord.filter((r) => r.out);
  expect([good.length, bad.length]).toEqual([144, 6]);

  let utr = 600100000000;
  let keyN = 0;
  const siteBase = example('order.create', 'smallest order').request;
  const siteOrder = (p) => {
    const m = structuredClone(siteBase);
    m.key = `FAKE-attack-key-${String(++keyN).padStart(6, '0')}`;
    Object.assign(m.payload.customer, { name: p.name, phone: p.phone, address: p.address, pincode: '411038' });
    m.payload.note = p.note;
    const reply = s.post(m);
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    const made = {
      ref: reply.data.ref, who: p, phone: p.phone, at: s.g.now, sub: 180, disc: 0, del: 89, total: 269, lines: [null],
      name: p.name, address: p.address, note: p.note, status: 'Placed', paymentRef: '', out: '', legacy: false,
    };
    book.orders.push(made);
    wantCustomer(book, p.phone);
    return made;
  };
  const rowOf = (ref) => s.sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1;
  const select = (o) => { s.g.active = { tab: 'Orders', row: rowOf(o.ref) }; };
  const markPaid = (o) => {
    select(o);
    const number = String(++utr);
    const text = run(s, 'markPaid', number);
    expect(text, o.ref).toMatch(/is Paid\.|has its payment number now/);
    o.paymentRef = number;
    if (!PAID.includes(o.status)) o.status = 'Paid';
    if (o.phone) wantCustomer(book, o.phone);
  };
  const markShipped = (o) => {
    select(o);
    expect(run(s, 'markShipped', '', `EM${utr}IN`), o.ref).toContain('is Shipped.');
    o.status = 'Shipped';
  };
  const delivered = (o) => {
    s.edit('Orders', rowOf(o.ref), 'status', [['Delivered']]);
    o.status = 'Delivered';
  };

  const gone = []; // { who: [...], day, mailFrom }
  const erase = (phone, answer = 'YES') => {
    const mine = book.orders.filter((o) => o.phone === phone);
    const who = people.filter((p) => p.phone === phone);
    const running = mine.filter((o) => ['Payment claimed', 'Paid', 'In making', 'Shipped'].includes(o.status));
    const text = run(s, 'eraseCustomer', phone, phone, answer);
    const asked = s.g.dialogs.some((d) => d.text.startsWith('Not finished yet'));
    expect(asked, `second question for ${mine.map((o) => o.ref)}`).toBe(running.length > 0);
    if (asked && answer === 'NO') {
      expect(text).toMatch(/^Nothing was changed\. Not finished yet/);
      return text;
    }
    for (const o of mine) {
      if (o.status === 'Placed' && !o.paymentRef) o.status = 'Cancelled';
      Object.assign(o, { phone: '', name: '', address: '', note: '', erased: true });
    }
    for (const c of book.customers) if (c.phone === phone) c.phone = '';
    book.erased.add(phone);
    gone.push({ who, day: Math.round((s.g.now - START) / DAY), mailFrom: s.g.mail.length, refs: mine.map((o) => o.ref), phone });
    return text;
  };

  /* ---- day 0: the site takes orders, two customers ask to be erased before bringing in ---- */
  const site = {};
  site.new1 = siteOrder(people[60]);
  site.e2 = siteOrder(people[3]);
  site.pay = siteOrder(people[4]);
  // Erased before bringing in: only old orders (person 20), and one with a new order too (person 3).
  const early1 = run(s, 'eraseCustomer', people[20].phone, people[20].phone);
  expect(early1).toMatch(/^Nothing was changed: no order, request or customer has this phone/);
  const early2 = erase(people[3].phone);
  expect(early2).toMatch(/^Erased: 1 order and 1 row in Customers/);

  /* ---- try and bring in ---- */
  const trial = run(s, 'tryOldOrders');
  expect(trial).toContain(`Rows in "Old orders": 152, and 1 empty`);
  expect(trial).toContain(`To bring in: 144 orders, together \u20b9${sum(good, (r) => r.total)}`);
  expect(trial).toContain('The same order again, counted once: 2');
  expect(trial).toContain('Left out: 6');
  expect(s.rows('Orders')).toHaveLength(3);

  const brought = run(s, 'bringInOldOrders', 'YES');
  expect(brought).toMatch(/^Not everything fits\. 150 orders in the old tab/);
  expect(brought).toContain(`144 are in Orders, together \u20b9${sum(good, (r) => r.total)}.`);
  expect(brought).toContain('6 are NOT in Orders');
  for (const o of good) book.orders.push(o);
  for (const o of good) if (PAID.includes(o.status)) wantCustomer(book, o.phone);
  s.g.sheets.splice(s.g.sheets.findIndex((t) => t.name === 'Old orders'), 1); // guide step 8.6

  // The two who asked before: their old orders are in the new Sheet now. A careful owner erases them again.
  expect(book.orders.some((o) => o.phone === people[20].phone)).toBe(true);
  expect(traces(s, [people[20]]).length).toBeGreaterThan(0);

  /* ---- the days ---- */
  let request;
  const PHOTO = load('request.uploadPhoto').cases[0].request.payload.base64;
  const ask = (p) => {
    const m = structuredClone(example('request.create', 'custom piece with two photos').request);
    m.key = `FAKE-attack-ask-${String(++keyN).padStart(6, '0')}`;
    Object.assign(m.payload.contact, { phone: p.phone, name: p.name });
    m.payload.description = `${p.note}, ${p.address}`;
    delete m.payload.contact.email;
    delete m.payload.contact.company;
    const { requestId, uploadTokens } = s.post(m).data;
    const uploads = uploadTokens.map((uploadToken, index) => {
      const bytes = Buffer.from(PHOTO, 'base64');
      bytes[bytes.length - 1] = index + 1;
      return { v: 1, action: 'request.uploadPhoto', buildId: 'b1', hp: '', payload: { requestId, uploadToken, index, mime: 'image/jpeg', base64: bytes.toString('base64') } };
    });
    for (const u of uploads) expect(s.post(u).ok).toBe(true);
    return { requestId, message: m, uploads };
  };
  const find = (who, test = () => true) => book.orders.find((o) => o.who === who && !o.erased && test(o));
  const inMaking = good.find((o) => o.status === 'In making');
  const running = inMaking.who;

  let secondCopy = [];
  const PLAN = {
    0: () => { for (const i of [20, 3]) expect(erase(people[i].phone)).toMatch(/^Erased:/); request = ask(people[40]); },
    1: () => { site.e4 = siteOrder(people[15]); site.shipped = siteOrder(people[62]); markPaid(site.pay); },
    2: () => { expect(erase(people[12].phone)).toMatch(/^Erased:/); markPaid(site.shipped); markShipped(site.shipped); },
    3: () => { expect(erase(people[15].phone)).toMatch(/^Erased:/); site.lapses = siteOrder(people[61]); },
    4: () => { expect(erase(people[25].phone)).toMatch(/^Erased:/); },
    5: () => {
      // The second copy of the old Sheet: statuses changed there, and new orders of the old page.
      const open = good.filter((o) => o.status === 'Placed' && !book.erased.has(o.who.phone));
      const claimed = open.slice(0, 6);
      const verified = open.slice(6, 8);
      for (const o of claimed) oldRows[o.k].Status = 'CLAIMED PAID';
      for (const o of verified) oldRows[o.k].Status = 'VERIFIED';
      const later = [12, 15, 63, 64, 1, 2, 65, 66].map((i, n) => placeOld(shop, 150 + n, people[i], START + 2 * DAY + n * HOUR));
      const laterRows = rowsOf(shop).slice(150);
      secondCopy = [...oldRows, ...laterRows, { ...oldRows[10] }];
      oldTab(s, shuffled(secondCopy, 53), WIDE);
      const look = run(s, 'tryOldOrders');
      expect(look).toContain(`To bring in: 8 orders, together \u20b9${sum(later, (r) => r.total)}`);
      expect(look).toContain('Already in Orders: 144 orders');
      expect(look).toContain('further on than in Orders');
      expect(look).toMatch(/- Payment claimed there: row [\d, ]+\n/);
      expect(run(s, 'bringInOldOrders', 'YES')).toContain('152 are in Orders');
      s.g.sheets.splice(s.g.sheets.findIndex((t) => t.name === 'Old orders'), 1);
      for (const o of later) book.orders.push(o);
      for (const o of [...claimed, ...verified]) markPaid(o);
      // Nothing of an erased customer came back with the copy, except their new order of this week.
      for (const g of gone) expect(book.orders.filter((o) => g.refs.includes(o.ref)).every((o) => o.phone === '')).toBe(true);
    },
    6: () => {
      expect(erase(running.phone, 'NO')).toContain(inMaking.ref);
      expect(s.rows('Orders').find((r) => r.ref === inMaking.ref).name).toBe(running.name);
    },
    7: () => { expect(erase(people[40].phone)).toMatch(/^Erased: .*1 request, 2 photos/); },
    8: () => { expect(erase(people[9].phone)).toMatch(/^Erased:/); },
    9: () => { markPaid(find(people[60])); markShipped(find(people[60])); },
    10: () => { site.late = siteOrder(people[64]); markPaid(find(people[1], (o) => o.status === 'Placed') ?? site.late); },
    20: () => { expect(erase(people[44].phone)).toMatch(/^Erased:/); site.last = siteOrder(people[67]); },
    25: () => { delivered(site.shipped); },
    30: () => {
      for (const o of book.orders.filter((x) => x.who === running && !x.erased && ['Payment claimed', 'Paid', 'In making', 'Shipped'].includes(x.status))) delivered(o);
      expect(erase(running.phone)).toMatch(/^Erased:/);
    },
    45: () => { expect(erase(people[62].phone)).toMatch(/^Erased:/); },
  };

  const emptied = []; // names of backups that held an erased person, per day
  for (let day = 0; day <= 70; day++) {
    s.g.quota = 100;
    if (day > 0) {
      s.g.now = START + day * DAY - 3 * HOUR;
      s.clearCache();
      s.ctx.dailyJob();
      // The one rule of expiry: a site order, Placed, not paid, older than 72 hours.
      for (const o of book.orders) if (!o.legacy && o.status === 'Placed' && s.g.now - o.at > 72 * HOUR) o.status = 'Expired';
    }
    s.g.now = START + day * DAY;
    s.clearCache();
    const before = gone.length;
    PLAN[day]?.();
    // B: right after each erasure, nothing of the person is anywhere but in the backups made before.
    for (const g of gone.slice(before)) expect(traces(s, g.who, g.mailFrom), `after erasing on day ${g.day}`).toEqual([]);
    s.g.now = START + day * DAY + 11.5 * HOUR;
    s.clearCache();
    s.g.quota = 100;
    s.ctx.nightlyJob();
  }

  /* ---- the public answers for erased orders ---- */
  s.clearCache();
  const lookup = load('order.status').cases[0].request;
  for (const g of gone) {
    for (const ref of g.refs) {
      s.clearCache();
      const reply = s.post({ ...structuredClone(lookup), payload: { ref, phone: g.phone } });
      expect(reply.error?.code, ref).toBe('NOT_FOUND');
    }
  }
  // The photos of the erased request are gone, and a late photo is refused.
  expect(s.g.drive.filter((f) => f.name.startsWith(request.requestId))).toEqual([]);
  for (const u of request.uploads) expect(s.post(u).ok).toBe(false);
  expect(s.g.drive.filter((f) => f.name.startsWith(request.requestId))).toEqual([]);

  /* ---- every mail and the Log, over the whole story ---- */
  const everybody = people.filter((p) => book.orders.some((o) => o.who === p));
  const inMail = s.g.mail.map((m) => m.join('\n')).join('\n');
  for (const p of everybody) {
    for (const w of tokens(p)) expect(inMail.includes(w), `${w} in an email`).toBe(false);
    expect(phoneIn(p.phone).test(inMail), 'a phone in an email').toBe(false);
  }
  for (const r of s.rows('Log')) for (const v of Object.values(r)) expect(textOf(v)).not.toMatch(/Zna|Quarnby|mirthle|90000001/);
  // Persons 12 and 15 ordered again from the old page after they were erased: their new order is rightly there.
  const stayedGone = gone.filter((g) => !book.orders.some((o) => o.phone === g.phone));
  expect(gone.filter((g) => !stayedGone.includes(g)).map((g) => g.who[0].i)).toEqual([12, 15]);
  for (const g of stayedGone) expect(traces(s, g.who, g.mailFrom), `at the end, erased on day ${g.day}`).toEqual([]);

  /* ---- backups after 70 days ---- */
  const files = s.g.drive.filter((f) => f.bytes && f.name.includes('backup'));
  const ages = files.map((f) => (s.g.now - Date.parse(`${/\d{4}-\d\d-\d\d/.exec(f.name)[0]}T23:30:00+05:30`)) / DAY);
  expect(Math.max(...ages)).toBeLessThanOrEqual(55);
  for (const g of stayedGone.filter((x) => x.day <= 14)) {
    for (const f of files) for (const w of g.who.flatMap(tokens)) if (backupText(f).includes(w)) emptied.push(`${f.name}: ${w}`);
  }
  expect(emptied).toEqual([]);

  /* ---- A: the record against the Sheet ---- */
  const rows = s.rows('Orders');
  const items = s.rows('OrderItems');
  expect(rows).toHaveLength(book.orders.length);
  const wrong = [];
  for (const o of book.orders) {
    const mine = rows.filter((r) => r.ref === o.ref);
    if (mine.length !== 1) { wrong.push(`${o.ref}: ${mine.length} rows`); continue; }
    const r = mine[0];
    const want = {
      itemsSubtotal: o.sub, discount: o.disc, delivery: o.del, wrapFee: o.legacy ? 0 : r.wrapFee, total: o.total, status: o.status,
      name: o.name, phone: o.phone ? `+91${o.phone}` : '', address: o.address, note: o.note, paymentRef: o.paymentRef,
      channel: o.legacy ? 'legacy' : 'website', at: o.at,
    };
    const is = { ...r, paymentRef: String(r.paymentRef), at: r.createdAt.getTime() };
    for (const [k, v] of Object.entries(want)) if (is[k] !== v) wrong.push(`${o.ref} (${o.k ?? 'site'}): ${k} is ${is[k]}, record ${v}`);
    const lines = items.filter((l) => l.ref === o.ref);
    if (lines.length !== o.lines.length) wrong.push(`${o.ref}: ${lines.length} item rows, record ${o.lines.length}`);
    if (sum(lines, (l) => l.lineTotal) !== o.sub) wrong.push(`${o.ref}: items add up to ${sum(lines, (l) => l.lineTotal)}, record ${o.sub}`);
  }
  expect(wrong).toEqual([]);
  expect(items).toHaveLength(sum(book.orders, (o) => o.lines.length));
  expect(sum(rows, (r) => r.total)).toBe(sum(book.orders, (o) => o.total));

  const customers = s.rows('Customers');
  expect(customers).toHaveLength(book.customers.length);
  expect(customers.filter((c) => c.phone === '')).toHaveLength(book.customers.filter((c) => c.phone === '').length);
  const off = [];
  for (const c of book.customers.filter((x) => x.phone)) {
    const mine = customers.filter((r) => r.phone === `+91${c.phone}`);
    const paid = book.orders.filter((o) => o.phone === c.phone && PAID.includes(o.status));
    const want = [1, paid.length, sum(paid, (o) => o.sub - o.disc)];
    const is = [mine.length, mine[0]?.paidOrders, mine[0]?.netRevenue];
    if (String(want) !== String(is)) off.push(`person ${c.phone.slice(-3)}: rows, paid, net ${is}, record ${want}`);
  }
  expect(off).toEqual([]);

  process.stdout.write(
    `\nFINAL orders ${rows.length} (record ${book.orders.length}), sum ${sum(rows, (r) => r.total)} (record ${sum(book.orders, (o) => o.total)}), ` +
    `items ${items.length}, customers ${customers.length} (record ${book.customers.length}), of them emptied ${customers.filter((c) => c.phone === '').length}, ` +
    `net in Customers ${sum(customers, (c) => c.netRevenue || 0)}, erasures ${gone.length} of ${new Set(gone.map((g) => g.phone)).size} phones, backups left ${files.length}, mails ${s.g.mail.length}, left out 6\n`,
  );
}, 40_000);
