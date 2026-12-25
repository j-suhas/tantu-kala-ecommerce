// "First set-up": the tabs of the live Sheet (MIG-1, R-45, R-59).
import { describe, expect, test } from 'vitest';
import { probe, SETUP, createScript } from './harness.mjs';
import { HEAD, LIVE, liveScript, run } from './old-kit.mjs';
import { all } from './owner-kit.mjs';

const TABS = ['Orders', 'OrderItems', 'Customers', 'Requests', 'Reviews', 'Uploads', 'Settings', 'Publish log', 'Log', 'PriceList'];
const setUp = (s) => run(s, 'makeLiveTabs');
const changes = (s) => s.g.ops.filter((o) => /^(write|insert|rename|format|grow|protect|clear|delete)/.test(o));

test('a new Sheet gets the ten tabs and India time, and its own first tab stays', () => {
  const s = liveScript();
  expect(setUp(s)).toMatch(/^The tabs are there\./);
  expect(s.g.sheets.map((t) => t.name)).toEqual(['Sheet1', ...TABS]);
  for (const t of TABS) expect(s.sheet(t).rows, t).toEqual([[...s.ctx.TABS_[t]]]);
  expect(s.g.timeZone).toBe('Asia/Kolkata');
  expect(s.g.mail).toEqual([]);
});

test('a second time changes nothing, also when orders are there', () => {
  const s = liveScript();
  setUp(s);
  s.ctx.addRows_('Orders', [{ ref: 'TK-0101-0001' }]);
  const before = all(s);
  s.g.ops.length = 0;
  expect(setUp(s)).toBe('All tabs are there already. Nothing was changed.');
  expect(all(s)).toBe(before);
  expect(changes(s)).toEqual([]);
});

describe('the Script Properties come first', () => {
  const cases = [
    ['ENV', [undefined, '', 'test', 'live']],
    ['SITE_URL', [undefined, 'https://shop.example', `${LIVE.SITE_URL}/`]],
    ['PAY_TOKEN_SECRET', [undefined, 'short', SETUP.PAY_TOKEN_SECRET, LIVE.BUILD_TOKEN]],
    ['BUILD_TOKEN', [undefined, 'short', SETUP.BUILD_TOKEN, 'b '.repeat(20)]],
    ['OWNER_EMAIL', [undefined, ' ', 'nobody', ['a', 'example.com'].join('@'), `${LIVE.OWNER_EMAIL},`]],
    ['DEPLOY_HOOK_PRODUCTION', [undefined, 'https://hook.example/secret-part']],
    ['TEST_SHEET_ID', ['some-id-of-a-sheet']],
    ['DEPLOY_HOOK_TEST', ['https://hook.example/secret-part']],
  ];
  test.each(cases)('%s: each wrong value is named and not shown, and nothing is made', (name, values) => {
    for (const value of values) {
      const s = liveScript();
      if (value === undefined) delete s.g.props[name];
      else s.g.props[name] = value;
      const text = setUp(s);
      expect(text, String(value)).toMatch(new RegExp(`^Nothing was changed\\.[\\s\\S]*${name}`));
      if (value && value.trim().length > 6) expect(text).not.toContain(value.trim());
      for (const good of Object.values(LIVE).filter((v) => v.length > 10)) expect(text).not.toContain(good);
      expect(s.g.sheets.map((t) => t.name)).toEqual(['Sheet1']);
      expect(changes(s)).toEqual([]);
    }
  });
  test('all of them at once, on a copy where nobody set anything', () => {
    const s = createScript({ props: {} });
    const text = setUp(s);
    for (const name of ['ENV', 'SITE_URL', 'PAY_TOKEN_SECRET', 'BUILD_TOKEN', 'OWNER_EMAIL', 'V1_ENABLED']) expect(text).toContain(name);
    expect(s.g.sheets).toEqual([]);
  });
  test('two owners with a comma between them are right', () => {
    expect(setUp(liveScript({ OWNER_EMAIL: `${LIVE.OWNER_EMAIL}, ${LIVE.OWNER_EMAIL}` }))).toMatch(/^The tabs are there/);
  });
  test('R-59: a copy that still takes orders of the old site is not set up', () => {
    const s = liveScript();
    s.ctx.V1_ENABLED = true;
    expect(setUp(s)).toMatch(/V1_ENABLED must be false/);
    expect(s.g.sheets).toHaveLength(1);
    delete s.ctx.V1_ENABLED; // after the old path is taken out
    s.ctx.V1_ENABLED = undefined;
    expect(setUp(s)).toMatch(/^The tabs are there/);
  });
});

describe('it never moves, empties or renames a tab that holds something', () => {
  test.each([['a row', ['x']]])('a tab "Orders" with %s', (_, cells) => {
    const s = liveScript();
    s.addSheet('Orders').rows.push(cells);
    const before = all(s);
    expect(setUp(s)).toMatch(/^Nothing was changed\. These tabs hold something else: Orders\./);
    expect(all(s)).toBe(before);
    expect(changes(s)).toEqual([]);
  });
  test('pasted into the old Sheet by mistake: it says stop, before anything else, and never to rename', () => {
    for (const props of [{}, { ENV: '', SITE_URL: '' }]) {
      const s = liveScript(props);
      s.addSheet('Orders').rows.push([...HEAD], ['x']);
      s.g.timeZone = 'Asia/Kolkata';
      const before = all(s);
      for (const item of ['makeLiveTabs', 'tryOldOrders', 'bringInOldOrders']) {
        const text = run(s, item, 'YES');
        expect(text).toBe('Nothing was changed. This looks like the old Sheet. Stop here and close it.');
      }
      expect(all(s)).toBe(before);
      expect(changes(s)).toEqual([]);
    }
  });
  test('no text of the set-up tells her to rename a tab', () => {
    const s = liveScript();
    s.addSheet('Customers').rows.push(['x']);
    expect(setUp(s)).not.toMatch(/rename/i);
  });
  test('a tab that went missing from a Sheet in use is not replaced by an empty one', () => {
    const s = liveScript();
    setUp(s);
    s.ctx.addRows_('OrderItems', [{ ref: 'TK-0101-0001' }]);
    s.sheet('Orders').name = 'Orders of last year';
    const before = all(s);
    expect(setUp(s)).toMatch(/in use already \(OrderItems\)[\s\S]*missing or empty: Orders\./);
    expect(all(s)).toBe(before);
  });
  test('empty tabs of the right name are used', () => {
    const s = liveScript();
    s.addSheet('Orders');
    expect(setUp(s)).toMatch(/^The tabs are there/);
    expect(s.g.sheets.filter((t) => t.name.startsWith('Orders'))).toHaveLength(1);
  });
});

test('a fault at every third call, then once more: the same Sheet as without a fault, and no text says a wrong thing', () => {
  const clean = liveScript();
  const calls = probe(clean);
  setUp(clean);
  const wanted = all(clean);
  // Date formats and the status list too: a tab whose first row came before them would count as made.
  const missing = (s) => TABS.filter((t) => { const n = (x) => x.g.ops.filter((o) => o === `format ${t}`).length; return n(s) < n(clean); });
  expect(calls.n).toBeGreaterThan(100);
  let stopped = 0;
  for (let n = 1; n <= calls.n; n += 3) {
    for (const when of ['before', 'after']) {
      const s = liveScript();
      const p = probe(s);
      const start = all(s);
      p.hook = (c) => { if (c.n === n && c.when === when) { p.hook = null; throw new Error('away'); } };
      let text = '';
      try { text = setUp(s); } catch { text = '(no window)'; }
      if (/^Nothing was changed/.test(text)) expect(all(s), `call ${n} ${when}`).toBe(start);
      if (/not finished/.test(text)) stopped++;
      p.hook = null;
      s.g.locked = false; // the run ended
      const again = setUp(s);
      expect(again, `call ${n} ${when}`).toMatch(/^(The tabs are there|All tabs are there)/);
      expect(all(s), `call ${n} ${when}`).toBe(wanted);
      expect(missing(s), `call ${n} ${when}`).toEqual([]);
    }
  }
  expect(stopped).toBeGreaterThan(20);
}, 120_000);
