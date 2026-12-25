// The repairs of the final review, area 1 (work/FIX/plan.md, points 1.1 to 1.8).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, test } from 'vitest';
import { load, PHONE } from '../contracts/load.mjs';
import { createScript, during, example, gsFiles, gsSource, HOUR, probe, readyScript, SETUP } from './harness.mjs';
import { asKeeper, choose, probeAll, withDrive } from './drive-kit.mjs';
import { at, DAY, ME, NEXT, OTHER, OWNER, put, row, shop, start, UTR } from './owner-kit.mjs';

const MINE = `+91${PHONE}`;
const order = (i = 0) => {
  const m = structuredClone(example('order.create', 'full order').request);
  m.key = `FAKE-fix-key--${String(i).padStart(8, '0')}`;
  m.payload.customer.phone = String(Number(PHONE) + i);
  return m;
};
const away = () => { throw new Error('Google is away'); };
const list = (s, title) => (s.g.mail.at(-1)?.[2] ?? '').split('\n\n').find((p) => p.startsWith(title))?.split('\n').slice(1) ?? [];
const erase = (s) => choose(s, 'eraseCustomer', PHONE, PHONE, 'YES');
const refOf = (i) => `TK-260101-22${[...String(i).padStart(2, '0')].map((d) => 'ABCDEFGHJK'[d]).join('')}`;

describe('1.1 Erase: the pieces of an own price are free text', () => {
  const log = (s, ...answers) => start(s, 'logOffsiteOrder', null, ...answers);
  const names = (s) => s.rows('OrderItems').map((r) => r.name);
  const keeper = () => asKeeper(withDrive(shop()));

  test('a choice of the customer inside the name of the line goes, amounts stay, and a second run finds nothing', () => {
    const s = keeper();
    const feed = structuredClone(load('pricing-feed').feed);
    const product = feed.products.find((p) => (p.personalisation ?? []).some((f) => f.type !== 'choice'));
    const fields = product.personalisation.map((f) => (f.type === 'choice' ? '1' : 'ZEB'));
    log(s, '', `1 ${product.name}`, ...fields, 'Zebra Person', PHONE, '', '', '', '', '', '');
    expect(names(s)).toEqual([expect.stringContaining('ZEB')]);
    const before = s.rows('OrderItems')[0];
    expect(before.slug).toBe('quote');
    expect(erase(s)).toMatch(/^Erased/);
    expect(JSON.stringify(s.g.sheets.map((t) => t.rows))).not.toMatch(/ZEB|Zebra/);
    expect(s.rows('OrderItems')).toEqual([{ ...before, name: '' }]);
    expect(erase(s)).toMatch(/^Nothing was changed: no order/);
  });
  test('the text after "other" goes too', () => {
    const s = keeper();
    log(s, '', 'other 1 doll for Zebra, Zebra Lane 9', 'Zebra Person', PHONE, '', '500', '', 'as agreed', '');
    expect(names(s)).toEqual([expect.stringContaining('Zebra Lane')]);
    expect(erase(s)).toMatch(/^Erased/);
    expect(names(s)).toEqual(['']);
  });
  test('as long as the name stands, the row is not done: a run that broke off there is finished by the next one', () => {
    const s = put(keeper(), ME, { phone: MINE });
    s.sheet('OrderItems').rows[1][1] = 'quote';
    s.sheet('OrderItems').rows[1][2] = '1 \u00d7 Keychain (Initials: ZB)';
    const p = probeAll(s);
    p.hook = (c) => { if (c.when === 'before' && c.name === 'OrderItems.setValues') away(); };
    expect(erase(s)).toMatch(/^It is not finished/);
    p.hook = null;
    expect(names(s)[0]).toContain('ZB');
    expect(erase(s)).toMatch(/^Erased/);
    expect(names(s)).toEqual(['']);
  });
  test('the name of a piece of the shop stays, and so does the line of somebody else', () => {
    const s = put(put(keeper(), ME, { phone: MINE }), NEXT, { phone: OTHER });
    const { rows } = s.sheet('OrderItems');
    rows[1][2] = 'Sample Rakhi Red';
    rows[2][1] = 'quote';
    rows[2][2] = 'a doll';
    erase(s);
    expect(names(s)).toEqual(['Sample Rakhi Red', 'a doll']);
  });
});

describe('1.2 Script Properties', () => {
  const reads = (s, act) => { s.g.propReads.length = 0; act(); return [...s.g.propReads].sort(); };

  test('no file asks Google for anything while it loads', () => {
    const ctx = vm.createContext({});
    for (const name of ['PropertiesService', 'SpreadsheetApp', 'CacheService', 'LockService', 'ScriptApp', 'MailApp', 'UrlFetchApp', 'Drive', 'Utilities', 'ContentService'])
      Object.defineProperty(ctx, name, { get: () => { throw new Error(`${name} while the files load`); } });
    for (const f of gsFiles()) expect(() => vm.runInContext(gsSource(f), ctx), f).not.toThrow();
  });
  test('only one file reads them, besides the old order path', () => {
    expect(gsFiles().filter((f) => gsSource(f).includes('PropertiesService'))).toEqual(['Code.gs', 'Props.gs']);
  });
  test('junk, a plain visit, a status by hand and Mark paid read none', () => {
    const s = put(shop(), ME);
    expect(createScript().g.propReads).toEqual([]);
    for (const junk of ['', 'x', '[]', '{}', '{"v":1}', JSON.stringify({ v: 1, action: 'nope', payload: {} })]) expect(reads(s, () => s.post(junk)), junk).toEqual([]);
    expect(reads(s, () => s.ctx.doGet())).toEqual([]);
    expect(reads(s, () => s.edit('Orders', 2, 'status', [['Payment claimed']]))).toEqual([]);
    expect(reads(s, () => start(s, 'markPaid', ME, UTR))).toEqual([]);
    expect(row(s, ME).status).toBe('Paid');
  });
  test('an order, its claim and both jobs read each property at most once', () => {
    const s = shop();
    let ref, claimToken;
    const counts = {
      order: reads(s, () => { ({ ref, claimToken } = s.post(order()).data); }),
      claim: reads(s, () => expect(s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken } }).ok).toBe(true)),
      dailyJob: reads(s, () => s.ctx.dailyJob()),
      nightlyJob: reads(s, () => s.ctx.nightlyJob()),
    };
    console.log('properties read in one run:', JSON.stringify(Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v.length]))));
    expect(counts.order).toEqual(['ENV', 'ORDERS_OPEN', 'OWNER_EMAIL', 'PAY_TOKEN_SECRET', 'SITE_URL']);
    expect(counts.claim).toEqual(['PAY_TOKEN_SECRET']);
    for (const [name, all] of Object.entries(counts)) expect(all.filter((k, i) => all.indexOf(k) !== i), name).toEqual([]);
  });
  test('a property that this run writes is read again', () => {
    const s = createScript();
    const seen = [];
    s.ctx.doGet = null;
    const inRun = s.ctx.onOpen;
    s.ctx.SpreadsheetApp.getUi = () => { // inside the run of onOpen
      seen.push(s.ctx.prop_('LAST_DIGEST'), s.ctx.prop_('LAST_DIGEST'));
      s.ctx.setProps_({ LAST_DIGEST: 'new' });
      seen.push(s.ctx.prop_('LAST_DIGEST'));
      throw new Error('enough');
    };
    expect(() => inRun()).toThrow('enough');
    expect(seen).toEqual(['', '', 'new']);
    expect(s.g.propReads).toEqual(['LAST_DIGEST', 'LAST_DIGEST']);
  });
  test('Google gives no properties: the shop says "try again" and saves nothing, a status and Mark paid still work', () => {
    const s = put(shop(), ME);
    s.g.fail.readProperty = away;
    expect(s.post(order()).error).toMatchObject({ code: 'SERVER', retryable: true });
    expect(s.rows('Orders')).toHaveLength(1);
    s.edit('Orders', 2, 'status', [['Payment claimed']]);
    expect(row(s, ME).statusAt).toEqual(at(0));
    expect(start(s, 'markPaid', ME, UTR)).toContain('Paid');
    expect(row(s, ME)).toMatchObject({ status: 'Paid', paymentRef: UTR });
    s.g.fail = {};
    expect(s.post(order()).ok).toBe(true);
  });
  test('an old order is saved without them too', () => {
    const s = createScript({ props: { ...SETUP, NOTIFY_EMAIL: 'owner (fake)' } });
    s.g.fail.readProperty = away;
    const old = load('legacy').cases.find((c) => c.request.items).request;
    s.post(old);
    expect(s.sheet('Orders').rows).toHaveLength(2);
  });
});

describe('1.3 the newest claim first', () => {
  test('thirty older claims do not hide the new one, in both lists', () => {
    const s = shop();
    for (let i = 0; i < 32; i++) put(s, refOf(i), { status: 'Payment claimed', claimedAt: at(-5 * DAY + i) });
    for (let i = 32; i < 64; i++) put(s, refOf(i), { status: 'Expired', statusAt: at(-6 * DAY), claimedAt: at(-5 * DAY + i) });
    put(s, ME, { status: 'Payment claimed', claimedAt: at(-HOUR) });
    put(s, NEXT, { status: 'Expired', statusAt: at(-6 * DAY), claimedAt: at(-HOUR) });
    s.ctx.dailyJob();
    const [open, closed] = [list(s, 'Payment claimed'), list(s, 'Says they paid')];
    expect([open.length, closed.length]).toEqual([31, 31]);
    expect(open.slice(0, 2).map((l) => l.split(',')[0])).toEqual([`- ${ME}`, `- ${refOf(31)}`]);
    expect(closed.slice(0, 2).map((l) => l.split(',')[0])).toEqual([`- ${NEXT}`, `- ${refOf(63)}`]);
  });
  test('a claim whose time she did not fill in is hers, not of a stranger: it stands on top', () => {
    const s = shop();
    for (let i = 0; i < 32; i++) put(s, refOf(i), { status: 'Payment claimed', claimedAt: at(-HOUR - i) });
    put(s, ME, { status: 'Payment claimed', claimedAt: '' });
    s.ctx.dailyJob();
    expect(list(s, 'Payment claimed')[0]).toContain(ME);
  });
});

describe('1.4 rows that a filter hides', () => {
  test('a status pasted over a filtered list: a hidden order keeps its time, and its late claim stays on the list', () => {
    const s = put(shop(), ME);
    put(s, NEXT, { status: 'Expired', statusAt: at(-2 * DAY), claimedAt: at(-DAY) });
    put(s, 'TK-260101-CCCC');
    s.sheet('Orders').filteredOut = [3];
    s.edit('Orders', 2, 'status', [['Cancelled'], ['Expired'], ['Cancelled']]);
    expect(s.rows('Orders').map((r) => r.statusAt.getTime())).toEqual([at(0), at(-2 * DAY), at(0)].map(Number));
    s.ctx.dailyJob();
    expect(list(s, 'Says they paid')).toEqual([expect.stringContaining(NEXT)]);
  });
  test('one cell that she chose gets its time, also when the filter hides the row right after', () => {
    const s = put(shop(), ME);
    s.sheet('Orders').filteredOut = [2];
    s.edit('Orders', 2, 'status', [['Paid']]);
    expect(row(s, ME)).toMatchObject({ statusAt: at(0), paidAt: at(0) });
  });
  test('Google cannot say it: she is told, and no time is written', () => {
    const s = put(put(shop(), ME), NEXT);
    s.g.fail.hidden = away;
    s.edit('Orders', 2, 'status', [['Paid'], ['Paid']]);
    expect(s.g.toasts.at(-1)).toMatch(/could not be noted/);
    expect(row(s, ME).statusAt).toEqual(at(-HOUR));
  });
});

describe('1.5 a long Log', () => {
  const left = (s) => s.rows('Log').filter((r) => /^a/.test(r.action)).map((r) => r.action);
  const seed = (s, action, days) => s.seed('Log', { time: at(-days * DAY), action });

  test('sixty single old rows at the end do not keep a large old block above them', () => {
    const s = shop();
    for (let i = 0; i < 300; i++) seed(s, 'a-block', 100);
    for (let i = 0; i < 60; i++) { seed(s, `a-new${i}`, 89); seed(s, `a-old${i}`, 91); }
    s.ctx.nightlyJob();
    expect(left(s).filter((a) => a === 'a-block')).toEqual([]);
    expect(left(s).filter((a) => a.startsWith('a-new'))).toHaveLength(60);
    expect(left(s).filter((a) => a.startsWith('a-old'))).toHaveLength(11); // 49 of them, with the block 50
    s.ctx.nightlyJob();
    expect(left(s)).toEqual(Array.from({ length: 60 }, (_, i) => `a-new${i}`));
  });

  const book = () => {
    const s = put(asKeeper(withDrive(shop())), ME, { phone: MINE, name: 'Zebra Person', status: 'Delivered' });
    for (let i = 0; i < 40; i++) s.seed('Log', { time: at(-DAY), action: 'x', code: 'OK', error: 'NO_ORDER' });
    return s;
  };
  /** Every read of the tab Log below the first row: { columns, locked }. */
  const readsOfLog = (s) => {
    const seen = [];
    const { getActiveSpreadsheet } = s.ctx.SpreadsheetApp;
    const spy = (sheet) => sheet && sheet.getName() === 'Log'
      ? { ...sheet, getRange: (r, c, nr = 1, nc = 1) => {
          const range = sheet.getRange(r, c, nr, nc);
          return { ...range, getValues: () => { if (nr > 1) seen.push({ columns: nc, locked: s.g.locked }); return range.getValues(); } };
        } }
      : sheet;
    s.ctx.SpreadsheetApp.getActiveSpreadsheet = () => {
      const book = getActiveSpreadsheet();
      return { ...book, getSheets: () => book.getSheets().map(spy), getSheetByName: (n) => spy(book.getSheetByName(n)) };
    };
    return seen;
  };
  test('Erase reads one column of Log, and never the whole of it while a customer waits for the lock', () => {
    const s = book();
    s.setCell('Log', 5, 'error', `zebra ${PHONE}`);
    const seen = readsOfLog(s);
    expect(erase(s)).toMatch(/^Erased/);
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.filter((r) => r.columns > 1 || r.locked)).toEqual([]);
    expect(s.rows('Log')[5]).toMatchObject({ action: 'x', code: 'OK', error: '' });
    console.log('reads of the Log column in one Erase:', seen.length);
  });
  test('without the phone in Log it takes no lock for that tab', () => {
    const locks = (s) => { s.g.ops.length = 0; erase(s); return s.g.ops.filter((o) => o === 'lock').length; };
    const [clean, dirty] = [book(), book()];
    dirty.setCell('Log', 5, 'error', `zebra ${PHONE}`);
    expect(locks(dirty) - locks(clean)).toBe(1);
  });
  test('an archive of Log with other columns is read and emptied by its own first row', () => {
    const s = book();
    s.seed('Log archive 2025-12-01 1200', { error: `zebra ${PHONE}`, time: at(-DAY), mine: 'keep' });
    s.seed('Log archive 2025-12-02 1200', { time: at(-DAY), words: 'no such column' });
    expect(erase(s)).toMatch(/^Erased/);
    expect(s.rows('Log archive 2025-12-01 1200')[0]).toMatchObject({ error: '', mine: 'keep' });
  });
  test('Log is sorted right before the write: the wrong row keeps its word or she is told', () => {
    const s = book();
    s.setCell('Log', 5, 'error', PHONE);
    s.setCell('Log', 34, 'error', 'KEEP');
    const p = probeAll(s);
    p.hook = (c) => { if (c.when === 'before' && c.name === 'Log.setValues') { p.hook = null; const { rows } = s.sheet('Log'); rows.push(...rows.splice(1).reverse()); } };
    expect(erase(s)).toMatch(/The tab Log was sorted/);
  });
});

describe('1.6 and 1.7 "Take orders on the site"', () => {
  const good = { PAY_TOKEN_SECRET: 'k'.repeat(43), BUILD_TOKEN: 'b'.repeat(43), ORDERS_OPEN: 'false' };

  test('refuses while the old order path is on, on every copy that is not the test copy', () => {
    for (const ENV of ['production', ' Production', '', 'live']) {
      const s = shop(good);
      s.g.props.ENV = ENV;
      expect(() => s.ctx.openOrders(), ENV).toThrow(/^Refused[\s\S]*V1_ENABLED[\s\S]*false/);
      expect(s.g.props.ORDERS_OPEN).toBe('false');
      s.ctx.V1_ENABLED = false;
      s.ctx.openOrders();
      expect(s.g.props.ORDERS_OPEN).toBe('true');
    }
  });
  test('the test copy opens with the old path on; both items work when that path is taken out', () => {
    const s = shop(good);
    s.ctx.openOrders();
    expect(s.g.props.ORDERS_OPEN).toBe('true');
    const without = gsSource('Code.gs').replace(/^var V1_ENABLED = .*$/m, '');
    const t = shop(good, { sources: { 'Code.gs': without } });
    expect(() => vm.runInContext('V1_ENABLED', t.ctx)).toThrow(/not defined/);
    t.g.props.ENV = 'production';
    t.ctx.openOrders();
    expect(t.g.props.ORDERS_OPEN).toBe('true');
    t.ctx.closeOrders();
    expect(t.g.toasts.at(-1)).not.toMatch(/old checkout/);
  });
  test('says when a daily job is missing in this account, and nothing when both are there', () => {
    const s = shop(good);
    s.ctx.openOrders();
    expect(s.g.toasts.at(-1)).toMatch(/takes orders now[\s\S]*daily jobs[\s\S]*Set up the daily jobs/);
    asKeeper(s); // only the job of the night
    s.ctx.openOrders();
    expect(s.g.toasts.at(-1)).toMatch(/daily jobs/);
    s.ctx.setUpDailyJobs();
    s.ctx.openOrders();
    expect(s.g.toasts.at(-1)).toBe('The order script takes orders now.');
  });
});

describe('1.7 a fault of the set-up tells the owner', () => {
  const broken = (props) => { const s = shop(props); s.sheet('Orders').rows[0][3] = 'Zebra'; return s; };

  test('one email a day with fixed words, whoever asks and however often', () => {
    const s = broken();
    for (let i = 0; i < 5; i++) { s.post(order(i)); s.g.now += HOUR; s.clearCache(); }
    expect(s.g.mail).toHaveLength(1);
    const [to, , text] = s.g.mail[0];
    expect(to).toBe(OWNER);
    expect(s.g.mail[0].join('\n')).not.toMatch(/Zebra|Sample|Pune|411038|[0-9]{4}/);
    expect(text).toContain('README');
    s.g.now += DAY;
    s.clearCache();
    s.post(order(9));
    expect(s.g.mail).toHaveLength(2);
    expect(s.g.mail[1]).toEqual(s.g.mail[0]);
  });
  test('a missing secret and a wrong address of the site count too; a closed shop, junk and a wrong total do not', () => {
    const mails = (s, message) => { s.post(message); return s.g.mail.length; };
    expect(mails(shop({ PAY_TOKEN_SECRET: '' }), order())).toBe(1);
    expect(mails(shop({ SITE_URL: 'nowhere' }), order())).toBe(1);
    expect(mails(shop({ ORDERS_OPEN: 'false' }), order())).toBe(0);
    expect(mails(shop(), 'x')).toBe(0);
    const wrong = order();
    wrong.payload.clientTotals.total += 1;
    expect(mails(shop(), wrong)).toBe(0);
  });
  test('nobody to write to, or only the emails that are kept back: none goes out, and the reply is the same', () => {
    const said = broken().post(order());
    const none = broken({ OWNER_EMAIL: ' ' });
    const { serverTime: _a, ...reply } = none.post(order());
    expect(reply).toEqual({ ok: said.ok, error: said.error });
    expect(none.g.mail).toEqual([]);
    const s = broken();
    s.g.quota = 20;
    s.post(order());
    expect(s.g.mail).toEqual([]);
    s.g.quota = 100;
    s.g.now += 6 * HOUR + 1;
    s.post(order());
    expect(s.g.mail).toHaveLength(1); // not used up by the try without quota
  });
  test('a flood on a broken Sheet reads the properties for this at most once in six hours', () => {
    const s = broken();
    s.post(order());
    s.g.propReads.length = 0;
    for (let i = 1; i < 20; i++) s.post(order(i));
    expect(s.g.propReads.filter((k) => k !== 'PAY_TOKEN_SECRET')).toEqual([]);
  });
  test('two messages at once: one email', () => {
    const s = broken();
    const done = during(s, 'LockService.getScriptLock', 'before', () => s.post(order(2)));
    s.post(order(1));
    expect(done.yet).toBe(true);
    expect(s.g.mail).toHaveLength(1);
  });
  test('a fault at any call for it changes no reply', () => {
    const calls = (() => { const s = broken(); const p = probe(s); s.post(order()); return p.n; })();
    const wanted = broken().post(order()).error;
    let same = 0;
    for (let n = 1; n <= calls; n++) {
      const s = broken();
      const p = probe(s);
      p.hook = (c) => { if (c.n === n && c.when === 'before') away(); };
      const { error } = s.post(order());
      expect(error.code).toBe('SERVER');
      if (error.message === wanted.message) same++;
    }
    expect(same).toBeGreaterThan(3);
  });
});

test('1.8 the limit of orders of a day is named once; orders she logged herself do not count', () => {
  const { count } = JSON.parse(readFileSync('tests/contracts/contract.json', 'utf8')).limits['order.day'];
  const run = (site, own) => {
    const s = shop({ LAST_DIGEST: at(-DAY).toISOString() });
    s.sheet('Orders').maxRows = 2000;
    for (let i = 0; i < site + own; i++) s.seed('Orders', { ref: `TK-260101-X${i}`, key: 'k', createdAt: at(HOUR), channel: i < site ? 'website' : 'whatsapp', total: 5, status: 'Delivered', statusAt: at(HOUR) });
    s.g.now += DAY;
    s.ctx.dailyJob();
    return s;
  };
  const s = run(count, 0);
  expect(list(s, 'The limit of a day')).toEqual([`- 2026-01-01: ${count} orders`]);
  s.g.now += DAY;
  s.ctx.dailyJob();
  expect(list(s, 'The limit of a day')).toEqual(s.g.mail.length === 1 ? expect.anything() : []);
  expect(list(run(count - 1, 5), 'The limit of a day')).toEqual([]);
});

test('the README has each new word', () => {
  const readme = readFileSync('apps-script/README.md', 'utf8');
  for (const word of ['`Props.gs`', '`SETUP_TOLD`']) expect(readme).toContain(word);
  expect(readyScript().g.propReads.length).toBeGreaterThan(0);
});
