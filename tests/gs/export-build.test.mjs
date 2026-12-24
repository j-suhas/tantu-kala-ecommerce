// What a build gets from the Sheet, with the build's own first step (scripts/pull-site-data.mjs) asking the real
// .gs code over a small server on this computer. And: publishing never touches the prices orders are checked against.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { BuildStop } from '../../scripts/build-target.mjs';
import { GENERATED, pullSiteData } from '../../scripts/pull-site-data.mjs';
import { SETTINGS } from '../../src/config/settings.mjs';
import { load, PHONE } from '../contracts/load.mjs';
import { example, HOUR, MINUTE } from './harness.mjs';
import { approve, BASE, newest, published, setValue, shop, SETUP, start } from './publish-kit.mjs';

let server;
let url;
let sheet; // the shop that answers
beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (part) => (body += part));
    req.on('end', () => res.end(JSON.stringify(sheet.post(body))));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${server.address().port}/macros/s/FAKE/exec`;
});
afterAll(() => server.close());
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

/** A build now: the data of the site, or { stopped } when the build stops and the site stays as it is. */
async function build(s) {
  sheet = s;
  const root = mkdtempSync(join(tmpdir(), 'pb2-'));
  roots.push(root);
  try {
    await pullSiteData({ root, env: { BUILD_TOKEN: SETUP.BUILD_TOKEN, PUBLIC_API_URL: url }, files: {}, tryMs: 5000, waitsMs: [1, 1], log: () => {} });
  } catch (error) {
    expect(error).toBeInstanceOf(BuildStop); // not a fault of this test
    expect(existsSync(join(root, GENERATED))).toBe(false);
    return { stopped: true };
  }
  return JSON.parse(readFileSync(join(root, GENERATED), 'utf8'));
}
const COMMITTED = { settings: SETTINGS, reviews: [], settingsVersion: 'committed', source: 'fallback' };
const publishNow = (s) => { const text = start(s, 'publishSite', 'YES'); s.g.now += 5 * MINUTE; return text; };
const refused = { code: 404, body: {} };

describe('a build gets the last publish, never the open tab', () => {
  test('before the first publish: the values of the repository and no reviews, whatever stands in the tabs', async () => {
    for (const change of [() => {}, (s) => setValue(s, 'shipping.standard', 5), (s) => { s.sheet('Settings').rows.splice(1); }]) {
      const s = approve(shop());
      change(s);
      expect(await build(s)).toEqual(COMMITTED);
      expect(s.rows('Log').at(-1)).toMatchObject({ action: 'site.export', code: 'SERVER', error: 'NOT_PUBLISHED' });
    }
  });
  test('after it: the published values, also when the tab has others, a mistake, or is empty', async () => {
    for (const change of [(s) => setValue(s, 'shipping.standard', 5), (s) => setValue(s, 'shipping.standard', 'free'), (s) => { s.sheet('Settings').rows.splice(1); }, (s) => { s.sheet('Settings').rows[0][1] = 'amount'; }]) {
      const s = shop();
      publishNow(s);
      change(s);
      expect(await build(s)).toMatchObject({ settings: BASE, settingsVersion: newest(s).version, source: 'sheet' });
    }
  });
  test('a second publish replaces it; one that was not sent does not', async () => {
    const s = shop();
    publishNow(s);
    setValue(s, 'giftWrap.fee', 40);
    s.web.hook = refused;
    publishNow(s);
    expect((await build(s)).settings.giftWrap.fee).toBe(30);
    s.web.hook = { code: 200, body: { success: true } };
    publishNow(s);
    expect(await build(s)).toMatchObject({ settings: { giftWrap: { fee: 40 } }, settingsVersion: newest(s).version });
  });
  test('the time of the last publish became text, or lies ahead: still the last one, not the older one', async () => {
    for (const time of ['yesterday', '', new Date('2027-01-01T00:00:00Z')]) {
      const s = shop();
      publishNow(s);
      setValue(s, 'giftWrap.fee', 40);
      publishNow(s);
      s.setCell('Publish log', 1, 'time', time instanceof Date ? s.date(time) : time);
      const { version } = newest(s);
      expect(await build(s)).toMatchObject({ settingsVersion: version, settings: { giftWrap: { fee: 40 } } });
      expect(publishNow(s)).toContain('has started');
      expect((await build(s)).settingsVersion).toBe(newest(s).version);
    }
  });
  test('she typed "Not sent" in the last rows: the one before counts, and its row must be right too', async () => {
    const s = shop();
    for (const fee of [30, 40, 50]) { setValue(s, 'giftWrap.fee', fee); publishNow(s); }
    s.setCell('Publish log', 2, 'result', 'Not sent');
    s.setCell('Publish log', 1, 'result', 'not sent ');
    expect(await build(s)).toMatchObject({ settingsVersion: published(s)[0].version, settings: BASE });
    s.setCell('Publish log', 0, 'snapshot', JSON.stringify({ ...BASE, giftWrap: { fee: 5 } }));
    expect(await build(s)).toEqual({ stopped: true });
  });
  test('a year of publishes: the property stays small, and the last one counts', async () => {
    const s = shop();
    for (let i = 0; i < 200; i++) publishNow(s);
    expect(s.g.props.LAST_PUBLISHED.length).toBeLessThan(2000);
    expect((await build(s)).settingsVersion).toBe(newest(s).version);
  });
  test('only a publish that was not sent: as before the first one', async () => {
    const s = shop();
    s.web.hook = refused;
    publishNow(s);
    expect(await build(s)).toEqual(COMMITTED);
  });
  test('without a clear answer it may be building, so a build gets it', async () => {
    const s = shop();
    s.web.hook = { code: 502, body: '' };
    publishNow(s);
    expect((await build(s)).settingsVersion).toBe(newest(s).version);
  });
  test('the log is sorted, or has a line of her own below, or a row with a time to come', async () => {
    const s = shop();
    publishNow(s);
    setValue(s, 'giftWrap.fee', 40);
    publishNow(s);
    const { version } = newest(s);
    const { rows } = s.sheet('Publish log');
    rows.push(...rows.splice(1).reverse(), ['', '', 'my own line', '']);
    rows[2][0] = s.date('2027-01-01T00:00:00Z'); // the older one
    expect(await build(s)).toMatchObject({ settingsVersion: version, settings: { giftWrap: { fee: 40 } } });
  });
});

describe('the last publish cannot be read: the build stops and the site stays, never back to the first prices', () => {
  const faults = {
    'the snapshot is no JSON': (s) => s.setCell('Publish log', 0, 'snapshot', 'x'),
    'somebody made it 100 percent off': (s) => s.setCell('Publish log', 0, 'snapshot', JSON.stringify({ ...BASE, offers: { auto: [{ minGoods: 0, percentOff: 100, label: 'x' }], codes: [] } })),
    'a phone in a label': (s) => s.setCell('Publish log', 0, 'snapshot', JSON.stringify({ ...BASE, offers: { auto: [{ minGoods: 0, percentOff: 5, label: `Call ${PHONE}` }], codes: [] } })),
    // R-48: an amount that is allowed, but that nobody published.
    'the snapshot has another allowed amount': (s) => s.setCell('Publish log', 0, 'snapshot', JSON.stringify({ ...BASE, shipping: { standard: 10, freeAbove: 599 } })),
    'the row is there twice': (s) => { const { rows } = s.sheet('Publish log'); rows.push([...rows[1]]); },
    'the version is no name': (s) => s.setCell('Publish log', 0, 'version', 'a b'),
    'the first row was changed': (s) => { s.sheet('Publish log').rows[0][1] = 'mine'; },
    'the tab was renamed': (s) => { s.sheet('Publish log').name = 'old log'; },
    'all rows were deleted': (s) => { s.sheet('Publish log').rows.splice(1); },
    'all rows, and the property is unreadable': (s) => { s.sheet('Publish log').rows.splice(1); s.g.props.LAST_PUBLISHED = '{'; },
    'its first row too': (s) => { s.sheet('Publish log').rows.length = 0; },
  };
  for (const [name, fault] of Object.entries(faults)) test(name, async () => {
    const s = shop();
    publishNow(s);
    fault(s);
    expect(await build(s)).toEqual({ stopped: true });
    // Her step: Publish. For a changed first row the window says undo or rename, and renaming is the harder way.
    if (name === 'the first row was changed') { expect(publishNow(s)).toMatch(/rename/); s.sheet('Publish log').name = 'old log'; }
    expect(publishNow(s)).toContain('has started');
    expect(await build(s)).toMatchObject({ settings: BASE, source: 'sheet' });
  });
  test('with an older publish in the log: a damaged last row never lets the older one out', async () => {
    const damage = {
      deleted: (s) => s.sheet('Publish log').rows.splice(2, 1),
      copied: (s) => { const { rows } = s.sheet('Publish log'); rows.push([...rows[2]]); },
      edited: (s) => s.setCell('Publish log', 1, 'snapshot', JSON.stringify(BASE)),
      'another version': (s) => s.setCell('Publish log', 1, 'version', 'S-260101-ZZZZ'),
      'the property is unreadable': (s) => { s.g.props.LAST_PUBLISHED = '{'; },
      'the property is gone, as in a copy of the Sheet': (s) => { delete s.g.props.LAST_PUBLISHED; },
    };
    for (const [name, change] of Object.entries(damage)) {
      const s = shop();
      publishNow(s);
      setValue(s, 'giftWrap.fee', 40);
      publishNow(s);
      change(s);
      expect(await build(s), name).toEqual({ stopped: true });
      expect(s.rows('Log').at(-1)).toMatchObject({ code: 'SERVER', error: 'PUBLISH_LOG' });
      const { version } = newest(s);
      s.web.site = (url) => ({ code: 200, body: url.includes('build.json') ? { buildId: 'b1', source: 'sheet', settingsVersion: version } : { settings: BASE, buildId: 'b1' } });
      const said = start(s, 'isItLive');
      expect(said, name).toMatch(/^It cannot be said\. .*Publish/s);
      // A refused publish repairs nothing, one that works does.
      s.web.hook = refused;
      publishNow(s);
      expect(await build(s), name).toEqual({ stopped: true });
      s.web.hook = { code: 200, body: { success: true } };
      expect(publishNow(s), name).toContain('has started');
      expect(await build(s), name).toMatchObject({ settings: { giftWrap: { fee: 40 } }, settingsVersion: newest(s).version });
    }
  });
  test('the row of the last publish was deleted and the next one was refused: still no first prices', async () => {
    const s = shop();
    publishNow(s);
    s.sheet('Publish log').rows.splice(1);
    s.web.hook = refused;
    publishNow(s);
    expect(await build(s)).toEqual({ stopped: true });
  });
  test('after "empty all tabs" on the test Sheet nothing is published any more', async () => {
    const s = shop();
    publishNow(s);
    s.ctx.resetTestSheet();
    expect(await build(s)).toEqual(COMMITTED);
  });
});

test('reviews have no snapshot: a build takes the approved ones of that moment, and leaves out one with a phone', async () => {
  const s = approve(shop());
  publishNow(s);
  approve(s, { text: 'Approved later.' });
  const [a, b] = [PHONE.slice(0, 5), PHONE.slice(5)];
  approve(s, { text: `Call ${a}\u200d - ${b}` }); // only the rule of the build sees this one
  const site = await build(s);
  expect(site.reviews.map((r) => r.text)).toEqual(['Sample review text.', 'Approved later.']);
  expect(s.rows('Log').at(-1)).toMatchObject({ code: 'OK', error: 'REVIEW_LEFT_OUT' });
});

describe('orders are checked against the prices of the live site, not of the Sheet', () => {
  const feed = (delivery, buildId = 'sample-build-1') => {
    const f = structuredClone(load('pricing-feed').feed);
    f.settings.shipping.standard = delivery;
    f.buildId = buildId;
    return { code: 200, body: f };
  };
  let n = 0;
  const order = (s, delivery, buildId = 'sample-build-1') => {
    const r = structuredClone(example('order.create', 'smallest order').request);
    r.key = `FAKE-publish-key-${String(++n).padStart(5, '0')}`;
    r.buildId = buildId;
    r.payload.clientTotals = { itemsSubtotal: 180, discount: 0, delivery, wrapFee: 0, total: 180 + delivery };
    const reply = s.post(r);
    return reply.ok ? 'OK' : reply.error.code;
  };
  const hooks = { 'started, not built yet': { code: 200, body: { success: true } }, 'refused': refused, 'no clear answer': { code: 502, body: '' } };
  for (const [name, hook] of Object.entries(hooks)) test(`a new delivery charge, ${name}: customers go on at the old one`, () => {
    const s = shop();
    s.web.site = feed(89);
    expect(order(s, 89)).toBe('OK');
    s.web.hook = hook;
    setValue(s, 'shipping.standard', 49);
    publishNow(s);
    for (let i = 0; i < 3; i++) { s.g.now += 3 * HOUR; expect(order(s, 89)).toBe('OK'); }
    s.clearCache(); // the list then comes from the site, or from the hidden tab
    expect(order(s, 89)).toBe('OK');
    s.clearCache();
    s.web.site = () => { throw new Error('the site is away'); };
    s.g.now += HOUR;
    expect(order(s, 89)).toBe('OK');
    expect(published(s)).toHaveLength(1);
  });
  test('the new build is online: a customer with the new page is taken at once, one with the old page sees the new total', () => {
    for (const buildId of ['sample-build-1', 'sample-build-2']) { // only settings changed, or code too
      const s = shop();
      s.web.site = feed(89);
      expect(order(s, 89)).toBe('OK');
      s.g.now += MINUTE;
      s.web.site = feed(49, buildId);
      expect(order(s, 49, buildId), buildId).toBe('OK');
      expect(order(s, 89)).toBe('PRICE_CHANGED');
    }
  });
});
