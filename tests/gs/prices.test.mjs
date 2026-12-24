// The price list (LLD-06 section 3): one fetch a minute, the last good list outlives the cache, and an old
// list never refuses a customer whose page is newer.
import { describe, expect, test } from 'vitest';
import { load } from '../contracts/load.mjs';
import { comparable, createScript, example, HOUR, MINUTE, problemsOf, readyScript, SETUP } from './harness.mjs';

const feed = () => structuredClone(load('pricing-feed').feed);
const withPrice = (price, buildId) => {
  const f = feed();
  f.products[0].price = price; // sample-rakhi-red, 10% off
  f.buildId = buildId;
  return f;
};
const AGAIN = example('order.create', 'try again').reply;
const NEVER = example('order.create', 'our fault, or ordering is off').reply;
let n = 0;
/** One piece of sample-rakhi-red as a page with this unit price would send it. */
const order = (unit = 180, buildId = 'sample-build-1', change = (r) => r) => {
  const r = structuredClone(example('order.create', 'smallest order').request);
  r.key = `FAKE-price-key-${String(++n).padStart(7, '0')}`;
  r.buildId = buildId;
  r.payload.clientTotals = { itemsSubtotal: unit, discount: 0, delivery: 89, wrapFee: 0, total: unit + 89 };
  return change(r);
};
const code = (reply) => {
  expect(problemsOf('order.create', reply)).toEqual([]);
  return reply.ok ? 'OK' : `${reply.error.code}${reply.error.code === 'SERVER' ? ` ${reply.error.retryable}` : ''}`;
};
const serve = (s, f) => (s.g.site = f && { code: 200, text: typeof f === 'string' ? f : JSON.stringify(f) });
const badLists = () => {
  const noSettings = feed();
  delete noSettings.settings;
  const textFee = feed();
  textFee.settings.shipping.standard = '89';
  const { buildId, ...noBuild } = feed();
  return { 'no settings (the feed of today)': noSettings, 'a fee as text': textFee, 'no build ID': noBuild, 'no products': { ...feed(), products: [] }, 'not JSON': '<html>', 'a list': '[]', null: 'null' };
};

describe('R-02: the script never skips the price check and never floods the site', () => {
  test('no list at all and the site is down: try again, nothing saved', () => {
    for (const site of [null, { code: 500, text: 'x' }, { code: 404, text: '' }]) {
      const s = readyScript();
      s.g.site = site;
      expect(s.post(order())).toEqual(AGAIN);
      expect(s.rows('Orders')).toEqual([]);
      expect(s.rows('OrderItems')).toEqual([]);
    }
  });
  for (const [name, list] of Object.entries(badLists())) {
    test(`no good list and the site gives a bad one (${name}): not retryable, nothing saved`, () => {
      const s = readyScript();
      serve(s, list);
      expect(s.post(order())).toEqual(NEVER);
      expect(s.post(order())).toEqual(NEVER);
      expect(s.g.fetches).toHaveLength(1);
      expect(s.rows('Orders')).toEqual([]);
    });
    test(`a bad list (${name}) never replaces the last good one, also not in the tab`, () => {
      const s = readyScript();
      expect(code(s.post(order()))).toBe('OK');
      const kept = JSON.stringify(s.rows('PriceList'));
      serve(s, list);
      s.g.now += 6 * MINUTE;
      expect(code(s.post(order()))).toBe('OK');
      expect(s.g.fetches).toHaveLength(2);
      s.clearCache();
      expect(code(s.post(order()))).toBe('OK');
      expect(JSON.stringify(s.rows('PriceList'))).toBe(kept);
    });
  }
  test('fifty orders in a row make one price fetch and no pincode fetch, with the site up or down', () => {
    for (const up of [true, false]) {
      const s = readyScript();
      if (!up) s.g.site = null;
      for (let i = 0; i < 50; i++) s.post(order());
      expect(s.g.fetches).toEqual([`${SETUP.SITE_URL}/pricing.json`]);
    }
  });
  test('at most one fetch a minute, whatever the build IDs say', () => {
    const s = readyScript();
    for (let second = 0; second < 600; second += 5) {
      s.post(order(180, `other-${second}`));
      s.g.now += 5000;
    }
    expect(s.g.fetches.length).toBeGreaterThan(8);
    expect(s.g.fetches.length).toBeLessThanOrEqual(10);
  });
  test('the same build ID: a new fetch after 5 minutes, not before', () => {
    const s = readyScript();
    s.post(order());
    s.g.now += 5 * MINUTE - 1000;
    s.post(order());
    expect(s.g.fetches).toHaveLength(1);
    s.g.now += 1000;
    s.post(order());
    expect(s.g.fetches).toHaveLength(2);
  });
  test('the site is down and a flood empties the cache: the list in the tab still takes orders', () => {
    const s = readyScript();
    s.post(order());
    s.g.site = null;
    for (let i = 0; i < 3; i++) {
      s.clearCache();
      s.g.now += 7 * HOUR;
      expect(code(s.post(order()))).toBe('OK');
    }
    expect(s.rows('Orders')).toHaveLength(4);
  });
  test('the cache is broken: orders are still taken', () => {
    const s = readyScript();
    s.g.fail.cache = () => { throw new Error('Google is away'); };
    expect(code(s.post(order()))).toBe('OK');
    expect(code(s.post(order()))).toBe('OK');
  });
});

describe('a price change', () => {
  test('a page from after the change, script still has the old list: it fetches and takes the order', () => {
    const s = readyScript();
    s.post(order());
    serve(s, withPrice(300, 'sample-build-2'));
    s.g.now += 2 * MINUTE;
    expect(code(s.post(order(270, 'sample-build-2')))).toBe('OK');
    expect(s.g.fetches).toHaveLength(2);
  });
  test('a tab open since before the change gets PRICE_CHANGED: a list of less than a minute old is current', () => {
    const s = readyScript();
    serve(s, withPrice(300, 'sample-build-2'));
    expect(code(s.post(order(270, 'sample-build-2')))).toBe('OK');
    const reply = s.post(order(180, 'sample-build-1'));
    expect(code(reply)).toBe('PRICE_CHANGED');
    expect(reply.error.detail.totals.total).toBe(359);
    s.g.now += 3 * MINUTE;
    expect(code(s.post(order(180, 'sample-build-1')))).toBe('PRICE_CHANGED');
    expect(s.g.fetches).toHaveLength(2);
  });
  test('the tab gets the new list, and a shorter one leaves nothing of the old', () => {
    const s = readyScript();
    const long = withPrice(200, 'long');
    long.products.push(...Array.from({ length: 900 }, (_, i) => ({ ...feed().products[0], slug: `extra-${i}`, name: '\u20b9 \ud83c\udf81 name' })));
    serve(s, long);
    expect(code(s.post(order(180, 'long')))).toBe('OK');
    expect(s.rows('PriceList').length).toBeGreaterThan(2);
    for (const r of s.rows('PriceList')) expect(r.text.length).toBeLessThanOrEqual(40000);
    s.clearCache();
    s.g.site = null;
    expect(code(s.post(order(180, 'long')))).toBe('OK'); // read back from the tab
    serve(s, withPrice(300, 'short'));
    s.g.now += 2 * MINUTE;
    expect(code(s.post(order(270, 'short')))).toBe('OK');
    expect(s.rows('PriceList').filter((r) => r.text !== '')).toHaveLength(1);
    s.clearCache();
    s.g.site = null;
    expect(code(s.post(order(270, 'short')))).toBe('OK');
  });
  test('the list is not written again while it is the same', () => {
    const s = readyScript();
    s.post(order());
    s.g.now += 6 * MINUTE;
    s.post(order());
    expect(s.g.ops.filter((o) => o === 'write PriceList')).toHaveLength(1);
  });
});

describe('an old list and a page from another build: never refused, asked to try again', () => {
  const old = () => {
    const s = readyScript();
    s.post(order());
    s.g.site = null;
    s.g.now += 2 * MINUTE;
    return s;
  };
  const cases = {
    PRICE_CHANGED: () => order(270, 'sample-build-2'),
    UNAVAILABLE: () => order(180, 'sample-build-2', (r) => ((r.payload.items[0].slug = 'brand-new'), r)),
    QUOTE_REQUIRED: () => order(180, 'sample-build-2', (r) => ((r.payload.items[0].qty = 26), r)),
    INVALID_FIELD: () => order(180, 'sample-build-2', (r) => ((r.payload.items[0].personalisation = { initials: 'AB' }), r)),
  };
  for (const [name, make] of Object.entries(cases)) {
    test(`${name} becomes SERVER, retryable; with the same build ID it stays ${name}`, () => {
      const s = old();
      expect(s.post(make())).toEqual(AGAIN);
      expect(code(s.post({ ...make(), buildId: 'sample-build-1' }))).toBe(name);
      expect(s.rows('Orders')).toHaveLength(1);
    });
  }
  test('nothing is wrong: the order is saved', () => {
    expect(code(old().post(order(180, 'sample-build-2')))).toBe('OK');
  });
  test('a bad list from the site counts as old too', () => {
    const s = old();
    serve(s, '<html>');
    expect(s.post(order(270, 'sample-build-2'))).toEqual(AGAIN);
  });
  test('the new list is lost from the cache before it is in the tab: the older one in the tab is old', () => {
    const s = readyScript();
    s.post(order());
    serve(s, withPrice(300, 'sample-build-2'));
    s.g.now += 2 * MINUTE;
    s.g.refuseLock = 1; // the tab keeps the first list
    s.post(order(1, 'sample-build-2'));
    expect(s.rows('PriceList')[0].buildId).toBe('sample-build-1');
    const text = [...s.g.cache].filter(([, v]) => v.value.startsWith('{"products"'));
    expect(text).toHaveLength(1);
    s.g.cache.delete(text[0][0]);
    expect(s.post(order(270, 'sample-build-2'))).toEqual(AGAIN);
    s.g.now += MINUTE;
    expect(code(s.post(order(270, 'sample-build-2')))).toBe('OK');
  });
  test('messages that come while the list is fetched do not fetch it too', () => {
    const s = readyScript();
    s.post(order());
    s.g.now += 6 * MINUTE;
    const fetch = s.ctx.UrlFetchApp.fetch;
    let during;
    s.ctx.UrlFetchApp.fetch = (...a) => {
      s.ctx.UrlFetchApp.fetch = fetch;
      during = [s.post(order()), s.post(order(270, 'sample-build-2'))];
      return fetch(...a);
    };
    expect(code(s.post(order()))).toBe('OK');
    expect(during.map(code)).toEqual(['OK', 'SERVER true']); // the page of the second may be right
    expect(s.g.fetches).toHaveLength(2);
  });
  test('a mismatch fetches again when the last try is 15 seconds old, not before, and only once', () => {
    const s = readyScript();
    s.post(order());
    serve(s, withPrice(300, 'sample-build-2'));
    s.g.now += 14_000;
    expect(code(s.post(order(270, 'sample-build-2')))).toBe('PRICE_CHANGED'); // the residue of B3
    expect(s.g.fetches).toHaveLength(1);
    s.g.now += 1000;
    expect(code(s.post(order(270, 'sample-build-2')))).toBe('OK');
    expect(s.g.fetches).toHaveLength(2);
    expect(code(s.post(order(1, 'sample-build-2')))).toBe('PRICE_CHANGED');
    expect(s.g.fetches).toHaveLength(2);
    s.g.now += 15_000;
    expect(code(s.post(order(1, 'sample-build-2')))).toBe('PRICE_CHANGED');
    expect(s.g.fetches).toHaveLength(3);
  });
  test('an order that fits does not fetch again after 15 seconds', () => {
    const s = readyScript();
    s.post(order());
    s.g.now += 30_000;
    expect(code(s.post(order()))).toBe('OK');
    expect(s.g.fetches).toHaveLength(1);
  });
  test('the site fails at the second fetch: a page of another build is asked to try again', () => {
    const s = readyScript();
    s.post(order());
    s.g.site = null;
    s.g.now += 20_000;
    expect(s.post(order(270, 'sample-build-2'))).toEqual(AGAIN);
    expect(code(s.post(order(270, 'sample-build-1')))).toBe('PRICE_CHANGED');
  });
  test('an old tab with a current list is refused as usual', () => {
    const s = readyScript();
    s.post(order());
    s.g.now += 2 * MINUTE;
    expect(code(s.post(order(160, 'sample-build-0')))).toBe('PRICE_CHANGED');
  });
});

describe('setup list: SITE_URL', () => {
  test('missing or wrong: SERVER, not retryable, no fetch', () => {
    for (const SITE_URL of [undefined, '', 'shop.example', 'https://shop.example/', 'https://shop.example/pricing.json', 'ftp://shop.example', ' https://shop.example', 'https://a@localhost']) {
      const props = { ...SETUP, SITE_URL };
      if (SITE_URL === undefined) delete props.SITE_URL;
      const s = readyScript({ props });
      expect(s.post(order()), String(SITE_URL)).toEqual(NEVER);
      expect(s.g.fetches).toEqual([]);
    }
  });
  test('http only on the test copy', () => {
    const s = readyScript({ props: { ...SETUP, SITE_URL: 'http://localhost:4321' } });
    expect(code(s.post(order()))).toBe('OK');
    s.g.props.ENV = 'production';
    expect(code(s.post(order()))).toBe('SERVER false');
  });
});

test('R-11: a key or campaign named like the price list changes nothing in the cache of the list', () => {
  const s = readyScript();
  s.post(order());
  for (const key of ['pricing', 'priceList', 'tk:priceList:', 'x'.repeat(300)]) {
    s.post({ ...order(), key });
    s.post({ v: 1, action: 'campaign.remaining', buildId: 'b', hp: '', payload: { campaignId: key.toLowerCase() } });
  }
  s.post({ ...order(), key: 'priceList-priceList-12' });
  expect(code(s.post(order()))).toBe('OK');
  expect(code(s.post(order(1)))).toBe('PRICE_CHANGED');
  expect(s.g.fetches).toHaveLength(1);
});

test('the examples of the contract that depend on the list', () => {
  for (const id of ['page from another build, same prices', 'price went up', 'price went up, tab left open']) {
    const c = example('order.create', id);
    expect(comparable(readyScript().post(c.request)), id).toEqual(comparable(c.reply));
  }
  expect(createScript().g.fetches).toEqual([]);
});
