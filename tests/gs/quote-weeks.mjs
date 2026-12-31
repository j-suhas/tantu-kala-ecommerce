// Three weeks of requests in the owner's Sheet (tk-test-data on OPS-MENU part B). `orders` and `requests` are a record
// of what is true, worked out here and never asked from the script. After every step each cell is compared with it.
// Made-up people only. A refusal is followed literally until she has what she wanted: see follow().
import { expect } from 'vitest';
import { example, HOUR, MINUTE, NOON } from './harness.mjs';
import { asKeeper, probeAll } from './drive-kit.mjs';
import { DAY, shop, start } from './owner-kit.mjs';

const START = NOON - 12 * HOUR; // midnight in India
const PAID = ['Paid', 'In making', 'Shipped', 'Delivered'];
const OPEN = ['Placed', 'Payment claimed'];
const dayOf = (t) => new Date(t + 5.5 * HOUR).toISOString().slice(0, 10);
const plain = (v) => (Object.prototype.toString.call(v) === '[object Date]' ? v.getTime() : v);
const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** The cells of an order that the record knows. */
const CELLS = { status: 'status', statusAt: 'statusAt', claimedAt: 'claimedAt', paidAt: 'paidAt', paymentRef: 'paymentRef', valid: 'quoteValidUntil', name: 'name', phone: 'phone', address: 'address', pincode: 'pincode', city: 'city', state: 'state', goods: 'itemsSubtotal', discount: 'discount', delivery: 'delivery', wrapFee: 'wrapFee', cell: 'total', channel: 'channel' };

/**
 * `known`: true goes round the faults that quote-faults.test.mjs shows one by one. They are repaired, so it is false.
 */
export function runWeeks(seed, { days = 21, perDay = 14, known = false, more = {} } = {}) {
  const rnd = random(seed);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const one = (list) => list[int(0, list.length - 1)];
  const s = asKeeper(shop({}, more));
  const letters = random(seed + 1e6); // the references too come from the seed: a tab can be sorted by them
  s.ctx.Utilities.getUuid = () => String(letters());
  const p = probeAll(s);
  const orders = new Map();
  const requests = new Map();
  const firstTotal = new Map(); // ref -> the total when it was saved
  const named = new Set();
  const stats = {};
  const add = (name) => { stats[name] = (stats[name] ?? 0) + 1; };
  let serial = 0, utr = 600100000000, made = 0, lastDigest = START - 7 * DAY, doing = '';

  /* ---------- the Sheet ---------- */
  const head = (tab) => s.sheet(tab).rows[0];
  const lineNo = (tab, id) => s.sheet(tab).rows.findIndex((r) => r[0] === id);
  const type = (tab, id, column, value) => s.edit(tab, lineNo(tab, id) + 1, column, [[value]]);
  const here = () => [...orders.values()].filter((o) => o.where === 'here');
  const ofRequest = (r) => here().filter((o) => o.rq === r.id).sort((a, b) => a.made - b.made);
  const asksHere = () => [...requests.values()].filter((r) => r.where === 'here');
  const isOpen = (o) => OPEN.includes(o.status);
  const addsUp = (o) => o.goods - o.discount + o.delivery + o.wrapFee === o.cell;
  const canPay = (o) => o.where === 'here' && o.status === 'Placed' && o.paymentRef === '' && dayOf(s.g.now) <= o.valid && addsUp(o);
  const digits = (v) => { const d = String(v).replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, ''); return /^[6-9]\d{9}$/.test(d) ? d : ''; };

  const checkLink = (o) => {
    if (!o.link) return;
    const reply = s.post({ v: 1, action: 'order.payInfo', buildId: 'b1', hp: '', payload: { ref: o.link.get('ref'), payToken: o.link.get('t') } });
    if (canPay(o)) expect(reply.data, `link of ${o.ref}`).toEqual({ amount: o.total });
    else expect([reply.ok, reply.data], `link of ${o.ref}, ${o.status}`).toEqual([false, undefined]);
    add(canPay(o) ? 'linkOpen' : 'linkShut');
  };
  /** Do order and request tell the same story? If not, `why` says what she did by hand, or which window told her. */
  const story = (r) => {
    const o = orders.get(r.orderRef);
    const now = o?.where === 'here' ? o : null;
    if (r.erased) return '';
    if (r.status === 'Quoted' && !(now && isOpen(now))) return 'Quoted without an open order';
    if (r.status === 'Accepted' && !(now && PAID.includes(now.status))) return 'Accepted without a paid order';
    if (['New', 'Declined', 'Expired'].includes(r.status) && now && isOpen(now)) return `${r.status} with an open order`;
    return '';
  };
  const compare = (all = false) => {
    const rows = s.rows('Orders').filter((r) => r.ref !== '');
    expect(rows.map((r) => r.ref).sort()).toEqual(here().map((o) => o.ref).sort());
    for (const row of rows) {
      const o = orders.get(row.ref);
      expect(Object.fromEntries(Object.keys(CELLS).map((c) => [c, plain(row[CELLS[c]])])), o.ref).toEqual(Object.fromEntries(Object.keys(CELLS).map((c) => [c, o[c]])));
      if (!o.isTyped) expect(row.total, 'a saved total never changes').toBe(firstTotal.get(o.ref));
    }
    const items = s.rows('OrderItems');
    for (const o of here().filter((x) => x.rq || x.wasQuote)) {
      const mine = items.filter((i) => i.ref === o.ref);
      expect(mine.map((i) => [i.slug, i.name, i.qty, i.pieces, i.units, i.unitPrice, i.lineTotal]), o.ref).toEqual([['quote', o.item, 1, o.pieces, o.pieces, o.goods, o.goods]]);
    }
    expect(s.rows('Requests').filter((r) => r.id).map((r) => [r.id, r.status, r.orderRef, r.quotedValue, r.quoteValidUntil]).sort())
      .toEqual(asksHere().map((r) => [r.id, r.status, r.orderRef, r.value, r.valid]).sort());
    for (const r of asksHere()) {
      expect(ofRequest(r).filter(isOpen).length, `open orders of ${r.id}`).toBeLessThanOrEqual(r.twoByHand ? Infinity : 1);
      const is = story(r);
      if (is) expect(r.why, `${r.id}: ${is}, and nobody told her`).not.toBe('');
    }
    const quotes = [...orders.values()].filter((o) => o.link);
    (all ? quotes : quotes.filter(() => rnd() < 3 / quotes.length)).forEach(checkLink);
  };

  /* ---------- requests ---------- */
  const person = () => { const n = ++serial; return { n, name: `Buyer ${String.fromCharCode(65 + (n % 26))}${String.fromCharCode(65 + (Math.floor(n / 26) % 26))}`, phone: '9' + String(100 + n).padStart(9, '0') }; };
  const people = [];
  const someone = () => { if (people.length && rnd() < 0.25) return one(people); people.push(person()); return people.at(-1); };
  const fromSite = () => {
    const who = someone();
    const m = structuredClone(example('request.create', 'smallest request').request);
    m.key = `FAKE-weeks-${String(++serial).padStart(11, '0')}`;
    const hasPlace = rnd() < 0.5;
    const isBag = rnd() < 0.3;
    const quantity = rnd() < 0.7 ? int(1, 60) : undefined;
    m.payload = { type: isBag ? 'bulk' : 'custom', contact: { name: who.name, phone: who.phone }, photoCount: 0 };
    if (!isBag || rnd() < 0.5) m.payload.description = `Wish ${serial} of dolls,\nin red`;
    if (quantity) m.payload.quantity = quantity;
    if (isBag) m.payload.cart = [{ slug: 'sample-rakhi-red', qty: 12 }, { slug: 'sample-combo', qty: 3 }];
    if (hasPlace) m.payload.delivery = { address: `${who.n} Sample Street`, pincode: '411038', city: 'Pune', state: 'Maharashtra' };
    const reply = s.post(m);
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    const text = [m.payload.description, isBag ? '12 × sample-rakhi-red\n3 × sample-combo' : ''].filter(Boolean).join('\n').replace(/\n/g, '; ');
    const place = m.payload.delivery ?? { address: '', pincode: '', city: '', state: '' };
    const r = { id: reply.data.requestId, isOwn: false, name: who.name, phone: who.phone, ...place, text, pieces: quantity ?? (isBag ? 15 : 1), status: 'New', orderRef: '', value: '', valid: '', where: 'here', why: '', at: s.g.now };
    requests.set(r.id, r);
    add('requests');
  };
  /** One that she writes down herself: no key, a phone and a number as she types them. */
  const byHand = () => {
    const who = someone();
    const letters = [...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'];
    const id = `RQ-${dayOf(s.g.now).slice(2).replaceAll('-', '')}-${one(letters)}${one(letters)}${one(letters)}${one(letters)}`;
    if (requests.has(id)) return;
    const [cell, phone] = one([[Number(who.phone), who.phone], [`0${who.phone}`, who.phone], [`${who.phone.slice(0, 5)} ${who.phone.slice(5)}`, who.phone], ['', '']]);
    const [quantity, pieces] = one([['', 1], [8, 8], ['12', 12], ['about 30', 1]]);
    const description = `Talk ${++serial} in the shop`;
    const address = rnd() < 0.4 ? `${who.n} Sample Street` : '';
    s.seed('Requests', { id, type: 'custom', createdAt: s.date(s.g.now), name: who.name, phone: cell, quantity, description, address, pincode: address ? 411038 : '', status: 'New' });
    requests.set(id, { id, isOwn: true, name: who.name, phone, address, pincode: address ? '411038' : '', city: '', state: '', text: description, pieces, status: 'New', orderRef: '', value: '', valid: '', where: 'here', why: '', at: s.g.now });
    add('byHand');
  };

  /* ---------- what is not a request ---------- */
  const siteOrder = () => {
    const who = someone();
    const m = structuredClone(example('order.create', 'smallest order').request);
    m.key = `FAKE-weeks-${String(++serial).padStart(11, '0')}`;
    Object.assign(m.payload.customer, { name: who.name, phone: who.phone });
    const reply = s.post(m);
    expect(reply.data.total).toBe(269);
    const c = m.payload.customer;
    const o = { ref: reply.data.ref, rq: null, made: ++made, name: who.name, phone: `+91${who.phone}`, address: c.address, pincode: c.pincode, city: '', state: '', goods: 180, discount: 0, delivery: 89, wrapFee: 0, total: 269, cell: 269, channel: 'website', status: 'Placed', statusAt: s.g.now, claimedAt: '', paidAt: '', paymentRef: '', valid: '', created: s.g.now, where: 'here', units: 1, claimToken: reply.data.claimToken };
    orders.set(o.ref, o);
    firstTotal.set(o.ref, 269);
    add('siteOrders');
  };
  /** Another customer's order, written down by copying the row of a quote as the README says. */
  const copyRow = () => {
    const from = one(here().filter((o) => o.rq && addsUp(o)));
    if (!from) return;
    const who = person();
    const ref = `WA-${++serial}`;
    const line = [...s.sheet('Orders').rows[lineNo('Orders', from.ref)]];
    const at = (c) => head('Orders').indexOf(c);
    while (line.length < head('Orders').length) line.push('');
    for (const c of ['key', 'check']) line[at(c)] = '';
    for (let i = at('status'); i <= at('consignment'); i++) line[i] = '';
    line[0] = ref; line[at('createdAt')] = s.date(s.g.now); line[at('channel')] = 'whatsapp'; line[at('name')] = who.name; line[at('phone')] = `+91${who.phone}`; line[at('address')] = 'Copied Street';
    s.sheet('Orders').rows.push(line);
    s.sheet('OrderItems').rows.push(...s.sheet('OrderItems').rows.filter((r) => r[0] === from.ref).map((r) => [ref, r[1], 'Copied piece', ...r.slice(3)]));
    const o = { ...from, ref, rq: null, wasQuote: true, item: 'Copied piece', isTyped: true, made: ++made, name: who.name, phone: `+91${who.phone}`, address: 'Copied Street', channel: 'whatsapp', status: '', claimedAt: '', paidAt: '', paymentRef: '', valid: '', created: s.g.now, link: null, claimToken: null };
    orders.set(ref, o);
    setOrder(o, 'Placed');
    add('copies');
  };

  /* ---------- her hand ---------- */
  function setOrder(o, status, why = '') {
    if (o.status === status) return;
    type('Orders', o.ref, 'status', status);
    Object.assign(o, { status, statusAt: s.g.now });
    if (status === 'Paid' && o.paidAt === '') o.paidAt = s.g.now;
    for (const r of asksHere()) if (r.orderRef === o.ref && why) r.why = why;
  }
  const setRequest = (r, status, why) => { type('Requests', r.id, 'status', status); r.status = status; r.why = why; };
  const setLink = (r, ref, why) => { type('Requests', r.id, 'orderRef', ref); r.orderRef = ref; r.why = why; };
  const handStatus = () => {
    const o = one(here().filter((x) => x.rq && x.paymentRef === ''));
    if (!o) return;
    const status = one(['Cancelled', 'Cancelled', 'Placed', 'Payment claimed', 'Expired']);
    const other = here().some((x) => x !== o && x.rq === o.rq && isOpen(x));
    setOrder(o, status, `her hand: order ${status}`);
    const r = requests.get(o.rq);
    if (other && isOpen(o)) r.twoByHand = true;
    r.why = r.why || `her hand: order ${status}`;
    add('handOrder');
  };
  const handRequest = () => { const r = one(asksHere().filter((x) => !x.erased)); if (r) { const status = one(['New', 'Declined', 'Quoted', 'Accepted', 'Expired']); setRequest(r, status, `her hand: request ${status}`); add('handRequest'); } };
  const handLink = () => {
    const r = one(asksHere().filter((x) => !x.erased));
    if (!r) return;
    const mine = ofRequest(r);
    const site = here().filter((o) => !o.rq && !asksHere().some((x) => x.orderRef === o.ref));
    setLink(r, one(['', 'TK-260101-ZZZZ', ...(mine.length ? [mine[0].ref] : []), ...(site.length ? [one(site).ref] : [])]), 'her hand: orderRef');
    add('handLink');
  };
  /** Name, phone or address put right in the row of the order, where the README sends her. */
  const correct = () => {
    const o = one(here().filter((x) => x.rq && x.paymentRef === '' && !PAID.includes(x.status)));
    if (!o) return;
    const change = one([{ address: `${++serial} Right Street`, pincode: '411001' }, { name: `Right ${o.name}`.slice(0, 40) }, { phone: `+91${person().phone}` }]);
    for (const [c, v] of Object.entries(change)) type('Orders', o.ref, c, v);
    Object.assign(o, change);
    add('corrected');
  };
  const wrongTotal = () => {
    const o = one(here().filter((x) => x.rq && x.paymentRef === ''));
    if (!o || o.isTyped) return;
    type('Orders', o.ref, 'total', o.total + 100);
    Object.assign(o, { cell: o.total + 100, isTyped: true });
    add('wrongTotal');
  };
  const rightTotal = (o) => { type('Orders', o.ref, 'total', o.total); Object.assign(o, { cell: o.total, isTyped: false }); };
  const sort = () => {
    const tab = one(['Orders', 'Orders', 'Requests', 'OrderItems']);
    const c = int(0, head(tab).length - 1);
    const down = rnd() < 0.5;
    const text = (r) => (typeof plain(r[c]) === 'number' ? String(plain(r[c])).padStart(15, '0') : String(r[c] ?? ''));
    const [first, ...rest] = s.sheet(tab).rows;
    rest.sort((a, b) => (text(a) === '') - (text(b) === '') || (down ? -1 : 1) * (text(a) < text(b) ? -1 : text(a) > text(b) ? 1 : 0));
    s.sheet(tab).rows.splice(0, Infinity, first, ...rest);
    add('sorts');
  };
  /** Rows of closed orders that nobody paid go: deleted, or moved to an archive tab. */
  const takeAway = (list, where) => {
    for (const o of list) {
      const [line] = s.sheet('Orders').rows.splice(lineNo('Orders', o.ref), 1);
      if (where === 'archive') s.sheet('Orders archive 2026-01-01 0900').rows.push(line);
      else if (rnd() < 0.7) s.sheet('OrderItems').rows.splice(0, Infinity, ...s.sheet('OrderItems').rows.filter((r) => r[0] !== o.ref));
      o.where = where;
      for (const r of asksHere()) if (r.orderRef === o.ref) r.why = `her hand: ${where}`;
      add(where);
    }
  };
  const isDone = (o) => ['Cancelled', 'Expired'].includes(o.status) && o.paymentRef === '';
  const deleteRow = () => { const o = one(here().filter(isDone)); if (o) takeAway([o], 'deleted'); };
  const archive = () => {
    if (!s.sheet('Orders archive 2026-01-01 0900')) Object.assign(s.addSheet('Orders archive 2026-01-01 0900'), { rows: [[...head('Orders')]], maxCols: 36 });
    takeAway(here().filter((o) => isDone(o) && s.g.now - o.statusAt > 4 * DAY), 'archive');
  };

  /* ---------- a menu item, sometimes with Google away ---------- */
  /** Runs `work`. With `isFlaky` one call to Google fails, and the run ends there. `arm` gets what starts the count. */
  const run = (work, isFlaky, arm) => {
    let left = isFlaky ? int(1, 70) : Infinity;
    let failed = false;
    const hook = (c) => {
      if (--left > 0 || c.when !== when || /Ui|alert|prompt/.test(c.name)) return;
      p.hook = null;
      failed = true;
      if (/Lock$/.test(c.name)) s.g.locked = false; // Google frees it when the run ends
      throw new Error('Google is away');
    };
    const when = one(['before', 'after']);
    if (arm) arm(() => { p.hook = isFlaky ? hook : null; }); else p.hook = isFlaky ? hook : null;
    let text;
    try { text = work(); } finally { p.hook = null; s.g.locked = false; }
    if (failed) add('failures');
    return { text, failed };
  };

  /* ---------- Quote a request ---------- */
  /** What the window has to refuse, by the rules of LLD-06 section 6 and the rulings, or null. */
  const refusal = (r) => {
    if (r.status === 'Accepted') return ['accepted', /^Nothing was changed: .* is "Accepted", which means that its order is paid/];
    if (r.status === 'Declined') return ['declined', /Set the request to New, then choose Quote a request again/];
    const mine = ofRequest(r);
    if (r.orderRef !== '' && !mine.some((o) => o.ref === r.orderRef)) {
      return here().some((o) => o.ref === r.orderRef) ? ['other', /was not made with Quote a request.*Otherwise empty orderRef/] : ['gone', /it is not in Orders.*Otherwise empty orderRef/];
    }
    const running = mine.filter((o) => o.status !== 'Cancelled');
    const alive = running.length ? running : mine.filter((o) => o.paymentRef !== '').slice(-1);
    if (alive.length > 1) return ['two', /more than one order that is not cancelled/];
    const o = alive[0];
    const last = o ?? mine.at(-1);
    if (last && r.orderRef === '' && digits(last.phone) !== r.phone) return ['apart', /the phones are not the same.*Type TK-\S+ in "orderRef"/];
    if (o && PAID.includes(o.status)) return ['paid', /so it is paid and its price stays/];
    if (o && o.paymentRef !== '') return ['noted', /a payment is noted in paymentRef/];
    if (o && o.status === 'Payment claimed') return ['claimed', /the customer says it is paid/];
    if (!(o ?? mine.at(-1) ?? { phone: '' }).phone && r.phone === '') return ['phone', /has no phone.*Type it in "phone" in Requests/];
    return null;
  };
  /** Faults of quote-faults.test.mjs: the week goes round them. */
  const isKnownFault = (r, isRenewal) => {
    if (!known) return false;
    const mine = ofRequest(r);
    const alive = mine.filter((o) => o.status !== 'Cancelled' || o.paymentRef !== '');
    if (alive.length > 1 && alive.some((o) => o.status === 'Cancelled')) return add('known: refund and an open order') ?? true;
    if (!isRenewal && mine.some((o) => o.n === mine.length + 1)) return add('known: number of the key in use') ?? true;
    if (alive.length === 0 && mine.length > 1) {
      const last = mine.reduce((a, b) => (lineNo('Orders', a.ref) > lineNo('Orders', b.ref) ? a : b));
      if (last !== mine.at(-1)) return add('known: sorted, so an older order counts as the last one') ?? true;
    }
    return false;
  };
  const quote = (r, depth = 0) => {
    expect(depth, `the refusals for ${r.id} go round in circles`).toBeLessThan(7);
    if (isKnownFault(r, true)) return;
    const no = refusal(r);
    s.g.active = { tab: 'Requests', row: lineNo('Requests', r.id) + 1 };
    if (no) {
      const before = JSON.stringify(s.g.sheets.map((t) => t.rows));
      const text = start(s, 'quoteRequest', null);
      expect(text, r.id).toMatch(no[1]);
      expect(text).toMatch(/^Nothing was changed/);
      expect(JSON.stringify(s.g.sheets.map((t) => t.rows))).toBe(before);
      add(`refused: ${no[0]}`);
      if (rnd() < 0.8) follow(r, no[0], depth);
      return;
    }
    const mine = ofRequest(r);
    const old = mine.find((o) => o.status !== 'Cancelled');
    const last = old ?? mine.at(-1);
    let isSame = Boolean(last) && rnd() < 0.5;
    if (known && !isSame && isKnownFault(r, false)) isSame = true;
    let [goods, delivery] = isSame ? [last.goods, last.delivery] : [int(1, 90) * 100 + int(0, 9), one([0, 89, 150])];
    if (last && !isSame && rnd() < 0.15 && last.goods > 60) [goods, delivery] = [last.goods - 50, last.delivery + 50]; // the same total in other parts
    const isRenewal = Boolean(old) && old.goods === goods && old.delivery === delivery && addsUp(old);
    if (!isRenewal && isKnownFault(r, false)) return;

    const channel = one([['', 'whatsapp'], ['1', 'whatsapp'], ['2', 'instagram'], ['3', 'in-person']]);
    const isAsked = () => r.isOwn && !s.rows('Orders').some((x) => String(x.key).startsWith(`quote:${r.id}:`));
    const price = () => (last && isSame ? ['', ''] : [String(goods), String(delivery)]);
    const answers = (yes) => [...(isAsked() ? [channel[0]] : []), ...(rnd() < 0.1 ? ['77', '7', 'NO', String(goods), String(delivery)] : price()), yes];
    const others = JSON.stringify(s.rows('Orders').filter((x) => !mine.some((o) => o.ref === x.ref)).sort((a, b) => (a.ref < b.ref ? -1 : 1)));
    const other = () => JSON.stringify(s.rows('Orders').filter((x) => !mine.some((o) => o.ref === x.ref) && (orders.has(x.ref))).sort((a, b) => (a.ref < b.ref ? -1 : 1)));

    if (rnd() < 0.08) { // she closes the last window, or somebody changes something while it is open
      const what = old && rnd() < 0.7 ? () => { setOrder(old, 'Payment claimed', 'her hand: claimed'); return 'YES'; } : null;
      const text = start(s, 'quoteRequest', null, ...answers(what));
      if (what) expect(text).toMatch(/^Nothing was changed: .*(changed while this window was open|the customer says it is paid)/);
      add(what ? 'meanwhile' : 'closed');
      return;
    }
    const sorted = rnd() < 0.1 && !(known && !old && mine.length > 1); // sorted, another order would count as the last one
    const isFlaky = rnd() < 0.3;
    let arm = null; // the fault comes after her Yes, never while a window is open
    const list = answers(() => { if (sorted) sort(); arm(); return 'YES'; });
    let { text, failed } = run(() => start(s, 'quoteRequest', null, ...list), isFlaky, (set) => { arm = set; });
    if (failed) {
      expect(ofSheet(r).filter((x) => OPEN.includes(x.status)).length, 'open orders after a fault').toBeLessThanOrEqual(1);
      expect(other()).toBe(others);
      s.g.active = { tab: 'Requests', row: lineNo('Requests', r.id) + 1 };
      text = start(s, 'quoteRequest', null, ...(isAsked() ? [channel[0]] : []), String(goods), String(delivery), 'YES');
      add('quote after a fault');
    }
    expect(other(), 'orders of other customers').toBe(others);
    const valid = dayOf(s.g.now + 10 * DAY);
    let o = old;
    if (isRenewal) {
      if (old.status !== 'Placed') add('opened again');
      if (old.status !== 'Placed') Object.assign(old, { status: 'Placed', statusAt: s.g.now });
      old.valid = valid;
      add('renewed');
    } else {
      if (old) { Object.assign(old, { status: 'Cancelled', statusAt: s.g.now }); add('replaced'); }
      const fresh = ofSheet(r).filter((x) => !orders.has(x.ref));
      expect(fresh.length, text).toBe(1);
      const place = last?.address ? last : r;
      o = {
        ref: fresh[0].ref, rq: r.id, n: Number(fresh[0].key.split(':')[2]), made: ++made, name: last?.name || r.name, phone: `+91${digits(last?.phone ?? '') || r.phone}`,
        address: place.address, pincode: place.pincode, city: place.city, state: place.state, goods, discount: 0, delivery, wrapFee: 0, total: goods + delivery, cell: goods + delivery,
        channel: last ? last.channel : r.isOwn ? channel[1] : 'website', status: 'Placed', statusAt: s.g.now, claimedAt: '', paidAt: '', paymentRef: '', valid, created: s.g.now, where: 'here', item: r.text || `Quote for ${r.id}`, pieces: r.pieces, units: r.pieces,
      };
      expect(orders.has(o.ref)).toBe(false);
      orders.set(o.ref, o);
      firstTotal.set(o.ref, goods + delivery);
      add('quoted');
    }
    Object.assign(r, { status: 'Quoted', orderRef: o.ref, value: o.total, valid, why: '', twoByHand: false });
    expect(text).toContain(`${o.ref}`);
    expect(text).toContain(`until ${valid}`);
    expect(/There is no address yet/.test(text)).toBe(o.address === '');
    expect(text).toMatch(/Copy this for the customer/);
    const link = new URLSearchParams(new URL(/https:\S+/.exec(text)[0]).hash.slice(1));
    if (o.link) expect(link.toString()).toBe(o.link.toString());
    o.link = link;
    expect(link.get('ref')).toBe(o.ref);
    checkLink(o);
    if (old && old !== o) checkLink(old);
  };
  const ofSheet = (r) => s.rows('Orders').filter((x) => String(x.key).startsWith(`quote:${r.id}:`));
  /** She does what the refusal says, word for word, and chooses the item again when it says so. */
  function follow(r, no, depth) {
    const mine = ofRequest(r);
    const again = () => quote(r, depth + 1);
    if (no === 'accepted') { if (!mine.some((o) => PAID.includes(o.status))) { setRequest(r, 'Quoted', 'told: set to Quoted'); again(); } return; }
    if (no === 'declined') { setRequest(r, 'New', 'told: set to New'); return again(); }
    if (no === 'other' || no === 'gone') { setLink(r, '', 'told: empty orderRef'); return again(); }
    if (no === 'apart') { setLink(r, (mine.find((o) => o.status !== 'Cancelled') ?? mine.filter((o) => o.paymentRef !== '').at(-1) ?? mine.at(-1)).ref, 'told: orderRef'); return again(); }
    if (no === 'two') {
      const keep = mine.find((o) => PAID.includes(o.status)) ?? mine.filter((o) => o.status !== 'Cancelled').at(-1);
      for (const o of mine) if (o !== keep) setOrder(o, 'Cancelled', 'told: set to Cancelled');
      r.twoByHand = false;
      return again();
    }
    if (no === 'paid') { if (r.status !== 'Accepted') setRequest(r, 'Accepted', 'told: set to Accepted'); return; }
    if (no === 'claimed') { const o = mine.find((x) => x.status === 'Payment claimed'); if (rnd() < 0.5) return pay(o); setOrder(o, 'Placed', 'told: set to Placed'); return again(); }
    if (no === 'phone') { const who = person(); type('Requests', r.id, 'phone', who.phone); r.phone = who.phone; return again(); }
  }

  /* ---------- money ---------- */
  const pay = (o) => {
    if (!o || o.where !== 'here' || PAID.includes(o.status) || o.paymentRef !== '') return;
    const r = o.rq ? requests.get(o.rq) : null;
    if (known && r && r.orderRef !== o.ref) { add('known: paid order is not the one in orderRef'); return; }
    if (!addsUp(o)) { expect(start(s, 'markPaid', o.ref, '1')).toMatch(/do not add up/); rightTotal(o); }
    const number = String(++utr);
    let { text, failed } = run(() => start(s, 'markPaid', o.ref, number), rnd() < 0.25);
    if (failed) text = start(s, 'markPaid', o.ref, number);
    Object.assign(o, { status: 'Paid', statusAt: s.g.now, paidAt: s.g.now, paymentRef: number });
    const mine = asksHere().filter((x) => x.orderRef === o.ref);
    if (mine.length === 1) Object.assign(mine[0], { status: 'Accepted', why: '' });
    if (mine.length > 1) expect(text).toContain('is in two rows of Requests');
    expect(/There is no address in this row/.test(text), text).toBe(o.address === '');
    const twice = r ? ofRequest(r).filter((x) => x !== o && x.where === 'here' && PAID.includes(x.status)) : [];
    for (const x of twice) expect(text).toContain(`Another order of this request is already paid: ${x.ref}, \u20b9${x.cell}.`);
    if (!twice.length) expect(text).not.toContain('Another order of this request');
    if (twice.length) add('paid twice');
    if (r?.where === 'here') {
      const others = ofRequest(r).filter((x) => x !== o && isOpen(x));
      for (const x of others) expect(text).toMatch(new RegExp(`set [^.]*${x.ref}[^.]* to Cancelled`));
      if (others.length) add('told of the other order');
      const isApart = r.orderRef !== o.ref && r.status !== 'Accepted';
      if (isApart) expect(text).toContain(`set ${r.id} in Requests to Accepted`);
      if (rnd() < 0.8) {
        for (const x of others) setOrder(x, 'Cancelled', 'told: set to Cancelled');
        if (isApart) setRequest(r, 'Accepted', 'told: set to Accepted');
      }
    }
    add('paid');
  };
  const undo = () => {
    const o = one(here().filter((x) => x.rq && x.status === 'Paid' && x.paymentRef !== '' && requests.get(x.rq).orderRef === x.ref));
    if (!o) return;
    expect(start(s, 'undoMarkPaid', o.ref, 'YES')).toContain('again, without a payment number');
    Object.assign(o, { status: o.claimedAt === '' ? 'Placed' : 'Payment claimed', statusAt: s.g.now, paidAt: '', paymentRef: '' });
    const r = asksHere().find((x) => x.orderRef === o.ref);
    if (r?.status === 'Accepted') Object.assign(r, { status: 'Quoted', why: '' });
    if (r && ofRequest(r).filter(isOpen).length > 1) r.twoByHand = true;
    add('undone');
  };
  const refund = () => { const o = one(here().filter((x) => x.status === 'Paid' && x.paymentRef !== '')); if (o) { setOrder(o, 'Cancelled', 'her hand: refund'); add('refunds'); } };
  const claim = () => {
    const o = one(here().filter((x) => (x.rq || x.claimToken) && !x.erased));
    if (!o) return;
    if (o.rq && rnd() < 0.5) { if (o.status === 'Placed') { setOrder(o, 'Payment claimed'); add('claims'); } return; }
    // "I've paid" on the site. Two customers at one moment, Expired and Cancelled ones too.
    const closed = ['Expired', 'Cancelled'].includes(o.status);
    if (o.status === 'Placed') Object.assign(o, { status: 'Payment claimed', statusAt: s.g.now, claimedAt: s.g.now });
    else if (closed && (o.claimedAt === '' || o.claimedAt < o.statusAt)) o.claimedAt = s.g.now;
    expect(s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: o.ref, claimToken: s.ctx.token_('claim', o.ref, '') } }).data).toEqual({ status: o.status });
    add('claims');
  };

  /* ---------- Erase ---------- */
  const erase = () => {
    const r = one(asksHere().filter((x) => x.phone && !x.erased));
    if (!r) return;
    const phone = r.phone;
    const has = (x) => digits(x.phone) === phone;
    const theirs = [...orders.values()].filter((o) => o.where !== 'deleted' && has(o));
    const asks = asksHere().filter(has);
    // An order whose phone she put right, while its request has the old one.
    const isSplit = theirs.some((o) => o.rq && !has(requests.get(o.rq))) || asks.some((x) => [...orders.values()].some((o) => o.rq === x.id && o.where !== 'deleted' && !has(o)));
    if (known && isSplit) { add('known: request and order with two phones'); return; }
    const secrets = [phone, ...(isSplit ? [] : [...theirs.map((o) => o.name), ...asks.map((x) => x.text)])].filter(Boolean);
    const text = start(s, 'eraseCustomer', null, phone, phone, 'YES', 'YES');
    expect(text).toMatch(/^Erased: /);
    if (isSplit) { expect(text).toMatch(/Left alone, because the phone there is another one: .*(TK|RQ)-/); add('erased a part'); }
    for (const x of asksHere()) if (theirs.some((o) => o.ref === x.orderRef)) x.why = 'erased';
    for (const o of theirs) {
      if (o.where === 'here' && o.status === 'Placed' && o.paymentRef === '') Object.assign(o, { status: 'Cancelled', statusAt: s.g.now });
      Object.assign(o, { name: '', phone: '', address: '', pincode: '', city: '', state: '', rq: null, wasQuote: o.wasQuote || Boolean(o.rq), item: '', erased: true });
    }
    for (const x of asks) {
      Object.assign(x, { name: '', phone: '', address: '', pincode: '', city: '', state: '', isOwn: true, text: x.text.includes('sample-rakhi') ? '12 × sample-rakhi-red; 3 × sample-combo' : '', why: 'erased' });
      if (['New', 'Quoted'].includes(x.status)) x.status = 'Declined';
    }
    // Not looked at: lines in OrderItems of an order whose row is gone. Nothing leads to their customer; the nightly email names them.
    const refs = new Set(['Orders', 'Orders archive 2026-01-01 0900'].flatMap((t) => (s.sheet(t)?.rows ?? []).map((r) => r[0])));
    const left = s.g.sheets.flatMap((t) => t.rows.filter((r) => (t.name !== 'OrderItems' || refs.has(r[0])) && !(t.name === 'Customers' && r[0] !== '' && digits(r[0]) !== phone)).map((r) => [t.name, JSON.stringify(r)]));
    const book = { includes: (word) => left.find(([, r]) => r.includes(word))?.join(' ') ?? false };
    for (const word of secrets.filter((w) => !/^12 ×/.test(w) && ![...orders.values(), ...requests.values()].some((x) => x.name === w && !has(x)))) expect(book.includes(word), `"${word}" after Erase`).toBe(false);
    add('erased');
  };

  /* ---------- the jobs ---------- */
  const listsOf = (mail) => Object.fromEntries((mail ?? '').split('\n\n').filter(Boolean).map((part) => { const [title, ...lines] = part.split('\n'); return [title.replace(/ \(\d+\)$/, ''), { count: Number(/\((\d+)\)$/.exec(title)?.[1]), lines }]; }));
  const daily = () => {
    const t = s.g.now;
    const closed = [];
    for (const o of here()) {
      if (o.status !== 'Placed' || o.paymentRef !== '') continue;
      if (o.valid !== '' ? dayOf(t) > o.valid : t - o.statusAt > 72 * HOUR) { Object.assign(o, { status: 'Expired', statusAt: t }); closed.push(o); add('expired'); }
    }
    for (const r of asksHere()) if (r.status === 'Quoted' && orders.get(r.orderRef)?.where === 'here' && orders.get(r.orderRef).status === 'Expired') Object.assign(r, { status: 'Expired', why: '' });
    for (const r of asksHere()) {
      const o = r.status === 'Quoted' ? orders.get(r.orderRef) : null;
      if (o?.where === 'here' && o.status === 'Cancelled' && !here().some((x) => x.rq === r.id && x.status !== 'Cancelled')) Object.assign(r, { status: 'Declined', why: '' });
    }
    const mails = s.g.mail.length;
    const isFlaky = rnd() < 0.2;
    const { failed } = run(() => { try { s.ctx.dailyJob(); return ''; } catch (err) { return err.message; } }, isFlaky);
    if (failed) s.ctx.dailyJob();
    const all = here();
    // One with a reference of her own, typed in the ten minutes before a list, is named in the next one too (part A).
    const fresh = all.filter((o) => !named.has(o.ref) || (o.ref.startsWith('WA-') && o.created > lastDigest - 10 * MINUTE));
    if (!failed) {
      expect(s.g.mail.length - mails).toBeLessThanOrEqual(1);
      const lists = listsOf(s.g.mail.slice(mails)[0]?.[2]);
      const line = (o) => { const i = lineNo('Orders', o.ref) + 1; return `${o.ref.startsWith('TK-') ? o.ref : `the order in row ${i}`}, ₹${o.cell}, ${o.status}`; };
      const is = (title, wanted) => {
        const got = Object.entries(lists).find(([name]) => name.startsWith(title))?.[1] ?? { count: 0, lines: [] };
        expect([title, got.count], got.lines.join('\n')).toEqual([title, wanted.length]);
        if (wanted.length <= 30) expect(got.lines.map((l) => /^- (.*?, .*?, [A-Z][a-z]+(?: [a-z]+)*)/.exec(l)[1]).sort(), title).toEqual(wanted.map(line).sort());
      };
      is('New orders since the last list', fresh);
      const isDeclined = (o) => { const mine = o.rq ? asksHere().filter((r) => r.id === o.rq) : []; return mine.length === 1 && mine[0].status === 'Declined'; };
      const declined = all.filter((o) => ((o.status === 'Placed' && o.paymentRef === '') || o.status === 'Payment claimed') && isDeclined(o));
      const nowhere = all.filter((o) => ['Paid', 'In making'].includes(o.status) && o.rq && o.address === '');
      is('Declined, but the customer can still pay', declined);
      is('Paid, but there is no address', nowhere);
      if (declined.length) add('declined and open');
      if (nowhere.length) add('paid without an address');
      is('Quotes that end soon and are not paid', all.filter((o) => o.status === 'Placed' && o.paymentRef === '' && o.valid !== '' && [dayOf(t), dayOf(t + DAY)].includes(o.valid) && !isDeclined(o)));
      is('Payment claimed, not checked yet', all.filter((o) => o.status === 'Payment claimed'));
      is('Not paid yet.', all.filter((o) => o.status === 'Placed' && o.paymentRef === '' && o.valid === '' && o.statusAt + DAY <= t && o.statusAt + DAY > lastDigest));
      is('Closed since the last list', all.filter((o) => o.status === 'Expired' && o.paymentRef === '' && o.statusAt > lastDigest && (o.claimedAt === '' || o.claimedAt < o.statusAt)));
      expect(lists['Requests without an answer']?.count ?? 0).toBe(asksHere().filter((r) => r.status === 'New').length);
      expect(Object.keys(lists).filter((title) => /limit of a day|went wrong/.test(title))).toEqual([]);
      if (s.g.mail.length > mails) { lastDigest = t; fresh.forEach((o) => named.add(o.ref)); }
    } else { lastDigest = t; fresh.forEach((o) => named.add(o.ref)); }
    // Customers: paid orders and their goods, by phone.
    const paid = {};
    for (const o of all) if (PAID.includes(o.status)) (paid[o.phone] ??= []).push(o);
    for (const c of s.rows('Customers').filter((x) => x.phone)) expect([c.phone, c.paidOrders, c.netRevenue]).toEqual([c.phone, (paid[c.phone] ?? []).length, (paid[c.phone] ?? []).reduce((n, o) => n + o.goods - o.discount, 0)]);
    add('dailyJobs');
  };
  const nightly = () => {
    const mails = s.g.mail.length;
    s.ctx.nightlyJob();
    const lists = listsOf(s.g.mail.slice(mails)[0]?.[2]);
    const wrong = here().filter((o) => !addsUp(o)).length;
    for (const [title, list] of Object.entries(lists)) {
      if (title.startsWith('A total that is not')) expect(list.count).toBe(wrong);
      else expect(title).toMatch(/^(Rows in OrderItems without|A payment number on an order that is not paid|Names, phones)/);
    }
  };
  /** The numbers of METRICS sections 1, 2 and 5, from the cells as a formula reads them, against the record. */
  const dashboard = () => {
    const rows = s.rows('Orders').filter((o) => PAID.includes(o.status));
    const refs = new Set(rows.map((o) => o.ref));
    const sum = (list, of) => list.reduce((n, x) => n + of(x), 0);
    const true_ = here().filter((o) => PAID.includes(o.status));
    const asks = s.rows('Requests').filter((r) => r.id);
    return {
      sheet: { orders: rows.length, revenue: sum(rows, (o) => o.itemsSubtotal - o.discount), units: sum(s.rows('OrderItems').filter((i) => refs.has(i.ref)), (i) => i.units), received: asks.length, quoted: asks.filter((r) => r.quotedValue !== '').length, converted: asks.filter((r) => refs.has(r.orderRef)).length },
      record: { orders: true_.length, revenue: sum(true_, (o) => o.goods - o.discount), units: sum(true_, (o) => o.units), received: asksHere().length, quoted: asksHere().filter((r) => r.value !== '').length, converted: asksHere().filter((r) => refs.has(r.orderRef)).length },
    };
  };

  /* ---------- the calendar ---------- */
  const isWaiting = (r) => r.status === 'New';
  const DO = [
    [8, 'a request from the site', fromSite], [3, 'a request by hand', byHand], [4, 'an order on the site', siteOrder],
    [11, 'quotes', () => { const r = one(asksHere().filter(isWaiting)); if (r) quote(r); }],
    [12, 'quotes again', () => { const r = one(asksHere().filter((x) => !isWaiting(x))); if (r) quote(r); }],
    [6, 'claim', claim], [6, 'Mark paid', () => pay(one(here().filter((o) => o.paymentRef === '' && !PAID.includes(o.status))))],
    [2, 'Undo Mark paid', undo], [2, 'refund', refund], [3, 'order status by hand', handStatus], [3, 'request status by hand', handRequest], [2, 'orderRef by hand', handLink],
    [4, 'corrects the order', correct], [1, 'types in a total', wrongTotal], [6, 'sorts', sort], [2, 'copies a row', copyRow], [2, 'deletes a row', deleteRow], [1, 'archive', archive], [1, 'Erase', erase],
  ];
  const weight = DO.reduce((n, [w]) => n + w, 0);
  const pick = () => { let n = rnd() * weight; return DO.find(([w]) => (n -= w) < 0); };
  for (let d = 0; d < days; d++) {
    const at = [];
    for (let i = 0; i < perDay; i++) at.push([START + d * DAY + int(1, 1438) * MINUTE + 7137 + i, ...pick().slice(1)]);
    if (rnd() < 0.9) at.push([START + d * DAY + 9 * HOUR + int(0, 25) * MINUTE, 'daily job', daily]);
    at.push([START + d * DAY + 23.5 * HOUR, 'nightly job', nightly]);
    for (const [t, what, work] of at.sort((a, b) => a[0] - b[0])) {
      s.g.now = t;
      s.g.quota = 100;
      doing = `[${what}, ${new Date(t + 5.5 * HOUR).toISOString().slice(0, 16)}, seed ${seed}]`;
      try { work(); compare(what === 'nightly job'); } catch (err) { err.message = `${doing} ${err.message}`; throw err; }
    }
  }
  const numbers = dashboard();
  expect(numbers.sheet, `the dashboard, seed ${seed}`).toEqual(numbers.record);
  return { stats, numbers, s };
}
