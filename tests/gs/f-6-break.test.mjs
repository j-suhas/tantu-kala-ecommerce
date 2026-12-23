// The breaker's tests for F-6: random orders, a fault at every call to Google, copies that arrive together,
// an owner who edits, and hostile messages. Report: work/F-6/tests/breaker.md. `test.fails` marks a fault
// that is known and open, by its number in the report: when it is mended, that test turns red, so take
// the ".fails" off.
import { describe, expect, test } from 'vitest';
import { checkReply } from '../../src/lib/api-guards';
import { envelope } from '../../src/lib/api-send';
import { computeTotals } from '../../src/lib/pricing';
import { clean, load, PHONE } from '../contracts/load.mjs';
import { createScript, example, MINUTE, readyScript } from './harness.mjs';

const FULL = example('order.create', 'full order').request;
const TABS = ['Orders', 'OrderItems', 'Customers', 'Log', 'PriceList'];
const AMOUNTS = ['itemsSubtotal', 'discount', 'delivery', 'wrapFee', 'total'];
/** The site takes these as proof that nothing is saved (savedNothing in src/lib/api.ts). */
const SAVED_NOTHING = ['PRICE_CHANGED', 'UNAVAILABLE', 'QUOTE_REQUIRED', 'RATE_LIMITED'];

/** Random numbers that are the same in every run. */
function dice(seed) {
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  return { int, pick: (list) => list[int(0, list.length - 1)], maybe: (p) => rnd() < p };
}
/** The reply as the site reads it, whatever was sent. Throws when doPost throws. */
const raw = (s, body) => s.ctx.doPost({ postData: { contents: body } }).text;
const send = (s, message) => checkReply('order.create', raw(s, JSON.stringify(message)));
const code = (reply) => (reply.ok ? 'OK' : reply.error.code);
const order = (i, change) => {
  const m = structuredClone(FULL);
  m.key = `K${i}`.padEnd(22, 'k');
  m.payload.customer.phone = String(Number(PHONE) + i);
  m.payload.customer.name = `Sample ${'ABCDEFGHIJ'[i % 10]}`;
  change?.(m.payload, m);
  return m;
};
const names = (s) => s.rows('Orders').map((r) => r.name);
const empty = (s) => {
  for (const t of TABS) s.sheet(t).rows.length = 1;
  s.g.cache.clear();
};

/** Shows every call to a Google service to `p.hook`, before and after it. */
function probe(s) {
  const p = { n: 0, calls: [], hook: null };
  const isService = (r) => r && typeof r === 'object' && !Array.isArray(r) && Object.values(r).some((x) => typeof x === 'function');
  const wrap = (target, label) =>
    new Proxy(target, {
      get(t, k) {
        if (typeof t[k] !== 'function') return t[k];
        return (...a) => {
          const name = `${label}.${String(k)}`;
          const n = ++p.n;
          p.calls.push(name);
          p.hook?.({ n, name, when: 'before', a });
          const r = t[k](...a);
          p.hook?.({ n, name, when: 'after', a });
          if (!isService(r)) return r;
          return wrap(r, r.getName ? r.getName() : k === 'getRange' ? label : String(k).replace(/^get/, ''));
        };
      },
    });
  for (const n of ['SpreadsheetApp', 'CacheService', 'LockService', 'PropertiesService', 'UrlFetchApp']) s.ctx[n] = wrap(s.ctx[n], n);
  return p;
}
/** Runs `act` once, right before or after the n-th call with this name. */
function during(s, name, when, act, nth = 1) {
  const p = probe(s);
  let seen = 0;
  p.hook = (c) => {
    if (c.name !== name || c.when !== when || ++seen !== nth) return;
    p.hook = null;
    act();
  };
}

/* ------------------------------ Money ------------------------------ */

const EDGES = ['2026-01-01T18:29:59.999Z', '2026-01-01T18:30:00.000Z', '2026-12-31T18:29:59.999Z', '2026-12-31T18:30:00.000Z', '2028-02-28T18:30:00.000Z', '2028-02-29T18:29:59.999Z', '2028-02-29T18:30:00.000Z', '2026-06-15T06:00:00.000Z'].map((t) => Date.parse(t));
const DAYS = ['2026-01-01', '2026-01-02', '2026-12-31', '2027-01-01', '2028-02-28', '2028-02-29', '2028-03-01', '2026-06-15'];

test('2,500 random bags, price lists, settings, codes and times: the reply and the rows are the numbers of the site', { timeout: 60_000 }, () => {
  const { int, pick, maybe } = dice(1);
  const s = readyScript();
  const seen = {};
  const piece = (slug, over) => ({ slug, name: `Piece ${slug}`, price: pick([1, int(1, 40), int(1, 600), int(100, 3000), 499, 500, 599]), discountPercent: pick([0, 0, 0, 70, 99, int(1, 99)]), status: pick(['available', 'made_to_order']), shippingClass: maybe(0.03) ? 'large' : 'standard', includes: [], personalisation: [], pieces: int(1, 4), tags: [], ...over });
  for (let i = 0; i < 2500; i++) {
    empty(s);
    s.g.now = pick(EDGES);
    const products = [0, 1, 2, 3].map((k) => piece(`piece-${k}`));
    const gap = maybe(0.5);
    products.push(piece('gone', { status: 'sold_out' }), piece('combo', { includes: [gap ? 'gone' : 'piece-0'] }));
    const settings = {
      shipping: { standard: pick([0, 49, 89, 500]), freeAbove: pick([0, 1, 300, 599, 1000]) },
      giftWrap: { fee: pick([0, 30, 99]) },
      giftMessage: { maxLength: 500 },
      cart: { bulkPitchQty: 10, quoteAboveQty: pick([1, 25, 25, 60]) },
      offers: {
        auto: Array.from({ length: int(0, 3) }, () => ({ minGoods: pick([0, 300, 500, 599, int(1, 2000)]), percentOff: int(1, 99), label: 'Offer \u20b91' })),
        codes: Array.from({ length: int(0, 4) }, (_, k) => ({ code: pick(['AAAA', 'BBBB', `CODE${k}`]), ...(maybe(0.6) ? { percentOff: int(1, 99) } : { freeDelivery: true }), ...(maybe(0.4) && { minGoods: pick([0, 300, 1000]) }), ...(maybe(0.4) && { validFrom: pick(DAYS) }), ...(maybe(0.4) && { validUntil: pick(DAYS) }) })),
      },
    };
    s.g.site = { code: 200, text: JSON.stringify({ products, settings, buildId: 'dev' }) };
    const items = Array.from({ length: int(1, 5) }, () => ({ slug: maybe(0.05) ? pick(['gone', 'combo', 'nope']) : `piece-${int(0, 3)}`, qty: pick([1, 1, 2, 3, int(1, 9)]) }));
    const offerCode = pick([undefined, undefined, 'aaaa', 'BBBB', 'code1', 'NOPE']);
    const giftWrap = pick([true, false, undefined]);
    const site = computeTotals({ lines: items, products, settings, code: offerCode, giftWrap, now: s.g.now });
    const isWrong = maybe(0.1);
    const clientTotals = Object.fromEntries(AMOUNTS.map((n) => [n, (site.ok && site[n]) || 0]));
    if (isWrong) clientTotals[pick(AMOUNTS)] += 1;
    const reply = send(s, order(1, (p, m) => ((m.buildId = 'dev'), (m.payload = { items, offerCode, giftWrap, customer: p.customer, clientTotals }))));
    const hasGap = gap && items.some((l) => l.slug === 'combo');
    const wanted = !site.ok || hasGap ? 'UNAVAILABLE' : site.quoteOnly ? 'QUOTE_REQUIRED' : isWrong ? 'PRICE_CHANGED' : 'OK';
    const about = JSON.stringify({ items, settings, products, reply });
    expect(code(reply), about).toBe(wanted);
    seen[wanted] = (seen[wanted] ?? 0) + 1;
    expect(s.rows('Orders'), about).toHaveLength(wanted === 'OK' ? 1 : 0);
    if (wanted === 'OK') {
      const [row] = s.rows('Orders');
      expect(reply.data.total, about).toBe(site.total);
      expect(AMOUNTS.map((n) => row[n]), about).toEqual(AMOUNTS.map((n) => site[n]));
      expect(s.rows('OrderItems').map((r) => [r.ref, r.slug, r.qty, r.unitPrice, r.lineTotal]), about).toEqual(site.lines.map((l) => [reply.data.ref, l.slug, l.qty, l.unitPrice, l.lineTotal]));
    }
    if (wanted === 'PRICE_CHANGED') {
      expect(AMOUNTS.map((n) => reply.error.detail.totals[n]), about).toEqual(AMOUNTS.map((n) => site[n]));
      expect(reply.error.detail.codeStatus, about).toBe(site.codeResult?.status ?? null);
    }
  }
  expect(seen.OK).toBeGreaterThan(1000);
  for (const c of ['UNAVAILABLE', 'QUOTE_REQUIRED', 'PRICE_CHANGED']) expect(seen[c]).toBeGreaterThan(100);
});

/* ------------------------------ One key, one order ------------------------------ */

describe('one order for one key, whatever happens in between', () => {
  // fail: the service throws once. kill: the script ends there. copy: the same message arrives and runs
  // to its end. other: somebody else's order does.
  for (const mode of ['fail', 'kill', 'copy', 'other']) {
    test(`${mode}, at every call to a Google service`, { timeout: 120_000 }, () => {
      const dry = readyScript();
      const total = probe(dry);
      expect(send(dry, FULL).ok).toBe(true);
      const mine = (s) => s.rows('Orders').filter((r) => r.key === FULL.key);
      for (let k = 1; k <= total.n; k++) {
        if (/\.get(Script|ActiveSpread)\w+$/.test(total.calls[k - 1])) continue; // does nothing yet
        // For the others "after this call" is the same moment as "before the next one".
        for (const when of mode === 'fail' ? ['before', 'after'] : ['before']) {
          const about = `${mode} ${when} call ${k}, ${total.calls[k - 1]}`;
          const s = readyScript();
          const p = probe(s);
          let nested;
          p.hook = (c) => {
            if (c.n !== k || c.when !== when) return;
            p.hook = mode === 'kill' ? () => { throw new Error('ended'); } : null;
            if (mode === 'fail' || mode === 'kill') throw new Error('a fault at Google');
            nested = send(s, mode === 'copy' ? FULL : order(5));
          };
          let first = send(s, FULL);
          if (mode === 'kill') first = null; // nobody got an answer
          p.hook = null;
          s.g.locked = false; // Google frees the lock when a script ends
          if (first && !first.ok) {
            expect([code(first), first.error.retryable], about).toEqual(['SERVER', true]);
            expect(SAVED_NOTHING, about).not.toContain(code(first));
          }
          s.g.now += MINUTE; // so that the price list may be fetched again
          const later = [send(s, FULL), send(s, FULL)];
          const answers = [first, mode === 'copy' ? nested : null, ...later].filter((r) => r?.ok).map((r) => r.data);
          expect(later.map(code), about).toEqual(['OK', 'OK']);
          expect(new Set(answers.map((d) => JSON.stringify(d))).size, about).toBe(1);
          expect(mine(s), about).toHaveLength(1);
          expect(mine(s)[0], about).toMatchObject({ ref: answers[0].ref, total: 519, name: FULL.payload.customer.name });
          const itemsOf = (ref) => s.rows('OrderItems').filter((i) => i.ref === ref).length;
          expect(itemsOf(answers[0].ref), about).toBe(2);
          const isOther = mode === 'other' && nested.ok;
          expect(s.rows('Orders'), about).toHaveLength(isOther ? 2 : 1);
          if (isOther) expect([itemsOf(nested.data.ref), names(s).includes('Sample F')], about).toEqual([2, true]);
          expect(s.rows('Customers').length, about).toBeLessThanOrEqual(isOther ? 2 : 1);
        }
      }
    });
  }

  const orders = (s) => s.sheet('Orders').rows;
  const blank = (n) => Array(n).fill('');
  const started = () => {
    const s = readyScript();
    for (const i of [1, 2, 3]) expect(send(s, order(i)).ok).toBe(true);
    return s;
  };

  test('an owner who sorts, deletes other rows, types rows and adds columns: a repeat gives the same order', () => {
    const edits = {
      sorts: (s) => orders(s).splice(1, 3, ...orders(s).slice(1).reverse()),
      'deletes another order': (s) => orders(s).splice(1, 1),
      'types rows above, below and far below': (s) => (orders(s).splice(1, 0, ['OWN-1', '', '', '', 'whatsapp']), orders(s).push(['OWN-2'], ...Array.from({ length: 40 }, () => []), ['', '', '', '', '', '', '', 'only a name'])),
      'adds a column on the right': (s) => ((s.sheet('Orders').maxCols = 40), orders(s).forEach((r, i) => ((r[35] = ''), (r[36] = `own ${i}`)))),
      'empties the other tabs': (s) => ['OrderItems', 'Customers', 'Log', 'PriceList'].forEach((t) => (s.sheet(t).rows.length = 1)),
      'moves the order on': (s) => s.setCell('Orders', 2, 'status', 'Shipped'),
    };
    for (const [what, edit] of Object.entries(edits)) {
      for (const cacheIsLost of [false, true]) {
        const s = started();
        const { ref } = s.rows('Orders')[2];
        edit(s);
        if (cacheIsLost) s.clearCache();
        const before = orders(s).length;
        expect(send(s, order(3)).data?.ref, what).toBe(ref);
        expect(orders(s), what).toHaveLength(before);
        expect(send(s, order(4)).ok, what).toBe(true);
        expect(names(s), what).toEqual(expect.arrayContaining(['Sample D', 'Sample E']));
      }
    }
  });

  test('an owner who sorts between finding the free row and writing it loses nothing', () => {
    const s = started();
    during(s, 'Orders.setValues', 'before', () => orders(s).splice(1, 3, ...orders(s).slice(1).reverse()));
    expect(send(s, order(4)).ok).toBe(true);
    expect(names(s).sort()).toEqual(['Sample B', 'Sample C', 'Sample D', 'Sample E']);
  });

  // The place of a new row is read first and written after. Whatever moves a row there in between is lost.
  test.fails('B1: the owner puts a row in the middle at that moment: the last order is not overwritten', () => {
    const s = started();
    during(s, 'Orders.setValues', 'before', () => orders(s).splice(2, 0, blank(35)));
    expect(send(s, order(4)).ok).toBe(true);
    expect(names(s)).toContain('Sample D'); // saved and answered with ok before
  });
  test.fails('B1: the owner writes down an order of his own at that moment: it is not overwritten', () => {
    const s = started();
    during(s, 'Orders.setValues', 'before', () => orders(s).push(['OWN-1', '', '', '', 'whatsapp', '', '', 'Sample Owner']));
    expect(send(s, order(4)).ok).toBe(true);
    expect(names(s)).toContain('Sample Owner');
  });

  // B2 is a model, not a fact about Google: a script that remembers what it read until the next flush().
  const remembers = (s) => {
    const app = s.ctx.SpreadsheetApp;
    let memo = new Map();
    const keep = (key, read) => (memo.has(key) || memo.set(key, read()), memo.get(key));
    const bound = (t, k) => (typeof t[k] === 'function' ? t[k].bind(t) : t[k]);
    const range = (r, tab, a) =>
      new Proxy(r, {
        get: (t, k) => {
          if (k === 'getValues') return () => keep(`${tab} ${a}`, () => t.getValues());
          if (k !== 'setValues') return bound(t, k);
          return (v) => {
            for (const key of [...memo.keys()]) if (key.startsWith(`${tab} `)) memo.delete(key);
            return t.setValues(v);
          };
        },
      });
    const tab = (sheet, n) =>
      new Proxy(sheet, {
        get: (t, k) => {
          if (k === 'getLastRow') return () => keep(`${n} last`, () => t.getLastRow());
          return k === 'getRange' ? (...a) => range(t.getRange(...a), n, a) : bound(t, k);
        },
      });
    const book = () =>
      new Proxy(app.getActiveSpreadsheet(), {
        get: (t, k) => (k === 'getSheetByName' ? (n) => (t.getSheetByName(n) ? tab(t.getSheetByName(n), n) : null) : bound(t, k)),
      });
    s.ctx.SpreadsheetApp = new Proxy(app, {
      get: (t, k) => {
        if (k === 'getActiveSpreadsheet') return book;
        return k === 'flush' ? () => (memo.clear(), t.flush()) : bound(t, k);
      },
    });
    /** Runs another message as a script of its own, with nothing remembered. */
    return (work) => {
      const own = memo;
      memo = new Map();
      try { return work(); } finally { memo = own; }
    };
  };
  const whileWaiting = (message) => {
    const s = started();
    const apart = remembers(s);
    const getLock = s.ctx.LockService.getScriptLock;
    let first;
    s.ctx.LockService.getScriptLock = () => {
      s.ctx.LockService.getScriptLock = getLock;
      first = apart(() => send(s, message)); // gets the lock first and is saved
      return getLock();
    };
    const second = send(s, order(4));
    return { s, first, second };
  };
  test.fails('B2 (model): another customer is saved while this one waits for the lock: both orders are there', () => {
    const { s, first, second } = whileWaiting(order(5));
    expect([first.ok, second.ok]).toEqual([true, true]);
    expect(names(s)).toEqual(['Sample B', 'Sample C', 'Sample D', 'Sample F', 'Sample E']);
  });
  test.fails('B2 (model): a copy is saved while this one waits for the lock: both get the same order', () => {
    const { first, second } = whileWaiting(order(4));
    expect(second.data).toEqual(first.data);
  });

  test.fails('B4: the owner copies a row to write down another order: a repeat never gives that other reference', () => {
    const s = started();
    const own = s.rows('Orders')[2].ref;
    const copy = [...orders(s)[3]];
    copy[0] = 'TK-260101-ZZZZ';
    copy[7] = 'Sample Other';
    orders(s).splice(1, 0, copy); // newest first
    s.clearCache();
    expect(send(s, order(3)).data?.ref ?? own).toBe(own);
  });
  test.fails('B5: the owner sorts between the two reads of a known key: the saved order is still found', () => {
    const s = started();
    // reads of Orders: the first row, the key by its remembered place, then the row again
    during(s, 'Orders.getValues', 'after', () => orders(s).splice(1, 3, ...orders(s).slice(1).reverse()), 2);
    expect(code(send(s, order(3)))).toBe('OK');
  });
});

/* ------------------------------ Good orders of the site ------------------------------ */

const FRAGMENTS = ['Flat 4', '1/2', '0012', '1e5', 'TRUE', '\n', '\r\n', '\t', '\u{1f600}', '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}', '\u{1f1ee}\u{1f1f3}', '\u0915\u094d\u200d\u0937', '\u0936\u093f\u0935\u093e\u091c\u0940 \u0928\u0917\u0930', '\u0ba4\u0bc6\u0bb0\u0bc1', '\u200b', '\u202e', '=SUM(A1)', '+91', '-5', '@home', "'", '"', '\\', ';', '  ', '\ud83d', '\u2028', '</script>', '\u0000', '\ufdfa', '\u0301', 'NULL', '\u{1f9f6}'.repeat(10)];
const NAMES = ['\u0938\u0941\u0939\u093e\u0938 \u091c\u092f\u092d\u093e\u092f\u0947', '\u0932\u0915\u094d\u0937\u094d\u092e\u0940', '\u0915\u094d\u200d\u0937\u092e\u093e', '\u0bb8\u0bcd\u0bb0\u0bc0 \u0bb2\u0b9f\u0bcd\u0b9a\u0bc1\u0bae\u0bbf', '\u0ba4\u0bae\u0bbf\u0bb4\u0bcd\u0b9a\u0bcd\u0b9a\u0bc6\u0bb2\u0bcd\u0bb5\u0bbf', "D'Souza", 'D\u2019Souza', 'A. P. J. Rao', 'Anne-Marie', 'Jose\u0301', 'Al', 'x'.repeat(50), '\u0928\u0940'.repeat(25)];
const OPTIONS = ['Red', '\u0932\u093e\u0932', 'Sky blue / \u0906\u0915\u093e\u0936\u0940', '1/2', '=1+1', 'TRUE', 'Red \u{1f600}', "Baby's pink", '0012'];

test('1,500 good orders as the site sends them, at midnight, on 31 December and 29 February: saved, every text as typed', { timeout: 60_000 }, () => {
  const { int, pick, maybe } = dice(3);
  const s = readyScript();
  const { feed } = load('pricing-feed');
  Object.assign(feed.products[0], { price: 40, discountPercent: 0, personalisation: [{ id: 'initials', label: 'Initials', type: 'text', maxLength: 60 }, { id: 'colour', label: '\u0930\u0902\u0917', type: 'choice', options: OPTIONS }] });
  s.g.site.text = JSON.stringify(feed);
  const text = (max, rule = 'text') => {
    let t = '';
    for (const n = int(0, max); t.length < n; ) t += pick(FRAGMENTS);
    return clean(t.slice(0, max), rule) || 'x';
  };
  for (let i = 0; i < 1500; i++) {
    empty(s);
    s.g.now = pick(EDGES);
    const items = Array.from({ length: maybe(0.05) ? 14 : int(1, 3) }, () => ({ slug: 'sample-rakhi-red', qty: 1, personalisation: { initials: text(60, 'line'), colour: pick(OPTIONS) } }));
    const site = computeTotals({ lines: items, products: feed.products, settings: feed.settings, now: s.g.now });
    const typed = { note: text(500), giftMessage: text(500) };
    const customer = { name: pick(NAMES), phone: PHONE, address: clean(`1 Test Street ${text(280)}`, 'text'), pincode: '411038', city: text(60, 'line'), state: text(60, 'line') };
    const clientTotals = Object.fromEntries(AMOUNTS.map((n) => [n, site[n]]));
    const body = envelope('order.create', { items, ...typed, customer, clientTotals }, { buildId: feed.buildId }, `-${i}`.padEnd(22, '_'));
    const reply = checkReply('order.create', raw(s, body));
    expect(code(reply), body).toBe('OK');
    const [row] = s.rows('Orders');
    expect(row, body).toMatchObject({ ...typed, ...customer, phone: `+91${PHONE}`, total: site.total });
    expect(s.rows('OrderItems').map((r) => r.personalisation), body).toEqual(items.map((l) => `Initials: ${l.personalisation.initials}; \u0930\u0902\u0917: ${l.personalisation.colour}`));
    const day = new Date(s.g.now + 5.5 * 60 * MINUTE).toISOString().slice(2, 10).replaceAll('-', '');
    expect(row.ref.slice(0, 10)).toBe(`TK-${day}-`);
  }
});

test.fails('B3: 30 seconds after a fetch the site is rebuilt with a new piece: the order for it is not refused as gone', () => {
  const s = readyScript();
  send(s, order(1)); // the script fetches the list
  const feed = JSON.parse(s.g.site.text);
  feed.buildId = 'sample-build-2';
  feed.products.push({ ...feed.products[0], slug: 'new-piece', price: 300, discountPercent: 0 });
  s.g.site.text = JSON.stringify(feed);
  s.g.now += MINUTE / 2;
  const m = order(2, (p, r) => {
    r.buildId = 'sample-build-2';
    r.payload = { items: [{ slug: 'new-piece', qty: 1 }], customer: p.customer, clientTotals: { itemsSubtotal: 300, discount: 0, delivery: 89, wrapFee: 0, total: 389 } };
  });
  expect(['OK', 'SERVER']).toContain(code(send(s, m))); // SERVER is "try again"
});

/* ------------------------------ Hostile messages ------------------------------ */

const deep = (n, open = '[', close = ']') => open.repeat(n) + close.repeat(n);
const ODD = ['null', 'true', '-0', '-1', '0.1', '1e999', '9007199254740993', '""', '"zebraMARK"', '"=1+1"', '[]', '{}', '[null]', '{"length":1}', '{"__proto__":{"ok":true}}', '{"toString":1,"valueOf":null}', '"\\ud800"', '"\\u0000"', deep(3000), deep(3000, '{"a":', '}').replace('{"a":}', '{}'), JSON.stringify('x'.repeat(90_000)), JSON.stringify(' '.repeat(90_000)), JSON.stringify('\u0928\u094d'.repeat(20_000)), JSON.stringify('a-'.repeat(30_000))];

describe('hostile messages', () => {
  const s = readyScript();
  const check = (body, action = 'order.create') => {
    const started = performance.now();
    const text = raw(s, body);
    expect(performance.now() - started, body.slice(0, 200)).toBeLessThan(3000);
    expect(text).not.toContain('zebraMARK');
    const reply = action === 'event.log' || action === 'site.export' ? JSON.parse(text) : checkReply(action, text);
    expect(code(reply), `${text} ${body.slice(0, 200)}`).not.toBe('BAD_REPLY');
    return reply;
  };
  for (const file of ['order.create', 'event.log', 'campaign.remaining', 'site.export']) {
    test(`${file}: ${ODD.length} odd values at every place of the message`, { timeout: 60_000 }, () => {
      const places = new Map();
      for (const { request } of load(file).cases) {
        const walk = (o, at) => {
          for (const k of Object.keys(o)) {
            const path = [...at, k];
            if (!places.has(path.join('/'))) places.set(path.join('/'), [request, path]);
            if (o[k] && typeof o[k] === 'object') walk(o[k], path);
          }
        };
        walk(request, []);
      }
      for (const [request, path] of places.values()) {
        for (const odd of ODD) {
          empty(s);
          const m = structuredClone(request);
          path.slice(0, -1).reduce((o, k) => o[k], m)[path.at(-1)] = '@@';
          const body = JSON.stringify(m).replace('"@@"', () => odd);
          check(body, file);
          check(body.replace('"payload":{', () => `"payload":{"__proto__":${odd},"zz":${odd},`), file);
        }
      }
    });
  }
  test('whole bodies: nothing, no JSON, no message, 300,000 levels, 600,000 characters', () => {
    const start = '{"v":1,"action":"order.create","payload":';
    for (const body of ['', 'null', '[]', '"x"', '5', '{', '\ufeff{"v":1}', '{"v":1,"v":2}', '{"v":1,"action":"__proto__","payload":{}}', deep(300_000), `${start}${deep(290_000)}}`, `${start}{"a":${deep(40_000)}}}`, 'x'.repeat(600_000), 'x'.repeat(600_001), `${start}{"a":"${'x'.repeat(599_000)}"}}`])
      expect(check(body).ok, body.slice(0, 60)).toBe(false);
    for (const e of [undefined, null, {}, { postData: null }, { postData: { contents: {} } }]) expect(code(checkReply('order.create', s.ctx.doPost(e).text))).toBe('SERVER');
  });
  test.fails('B6: a message that is too deep for the script never gets better: not "try again"', () => {
    const body = JSON.stringify(order(9, (p) => (p.zz = '@@'))).replace('"@@"', () => deep(45_000));
    expect(check(body)).toMatchObject({ ok: false, error: { code: 'SERVER', retryable: false } });
  });
});

/* ------------------------------ Growth ------------------------------ */

test('one order needs the same number of calls with 100 and with 5,000 saved orders', () => {
  const calls = [100, 5000].map((n) => {
    const s = readyScript();
    send(s, order(1));
    const copy = (tab, change) => {
      const sheet = s.sheet(tab);
      const row = sheet.rows[1];
      sheet.maxRows = 3 * n;
      for (let i = 0; i < n; i++) sheet.rows.push(change([...row], i));
    };
    copy('Orders', (r, i) => ((r[0] = `TK-251231-${i}`), (r[1] = `old-${i}`), (r[3] = s.date('2025-12-31T06:00:00Z')), r));
    copy('OrderItems', (r, i) => ((r[0] = `TK-251231-${i}`), r));
    copy('Customers', (r, i) => ((r[0] = `+91${8e9 + i}`), r));
    const p = probe(s);
    expect(send(s, order(2)).ok).toBe(true);
    return p.calls;
  });
  expect(calls[1]).toEqual(calls[0]);
  const count = (re) => calls[1].filter((c) => re.test(c)).length;
  expect([count(/getValues$/), count(/setValues$|appendRow$/), count(/flush$/)]).toEqual([8, 4, 2]);
});

test('v1 messages of every shape never throw, with and without the v2 tabs', () => {
  for (const isMigrated of [false, true]) {
    const s = createScript();
    if (isMigrated) s.ctx.migrateTestSheet();
    const base = load('legacy').cases[0].request;
    for (const k of Object.keys(base)) for (const odd of ODD) expect(typeof JSON.parse(raw(s, JSON.stringify({ ...base, [k]: '@@' }).replace('"@@"', () => odd))).ok).toBe('boolean');
    if (isMigrated) expect(s.rows('Orders')).toEqual([]);
  }
});
