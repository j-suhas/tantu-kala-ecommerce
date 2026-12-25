// Tabs, cells, references, migrate and reset (LLD-06 sections 3 to 5, step 6 of the plan).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createScript, gsFiles, gsSource, readyScript, SETUP, TEST_SHEET } from './harness.mjs';

const HOSTILE = ['=1+1', '+1', '-1', '@x', '\t=1', '\r=1', '\n=1', '=HYPERLINK("http://x.example","a")', "'quoted", "''", "'=1+1"];
const TYPED = ['1/2', '0012', '1e5', 'TRUE', '2026-01-01', '000', '+1', '3-4'];

describe('R-31, R-32: every cell goes through one helper', () => {
  test('text stays text, exactly as typed', () => {
    const s = readyScript();
    for (const text of [...HOSTILE, ...TYPED]) {
      s.ctx.addRows_('Uploads', [{ id: text, index: 1 }]);
      s.ctx.appendLogRow_({ error: text });
      expect(s.rows('Uploads').at(-1).id).toBe(text);
      expect(s.rows('Log').at(-1).error).toBe(text);
    }
    expect(s.rows('Uploads').at(-1).index).toBe(1); // a number stays a number
  });
  test('cells of a row that is there: text stays text, one write, and only columns side by side', () => {
    const s = readyScript();
    s.ctx.addRows_('Uploads', [{ id: 'a', index: 1 }, { id: 'b', index: 2 }]);
    const tab = s.ctx.openTab_('Uploads');
    for (const text of [...HOSTILE, ...TYPED]) {
      s.g.ops.length = 0;
      s.ctx.setCells_(tab, 3, { photoHash: text, fileId: text });
      expect(s.rows('Uploads')[1]).toMatchObject({ id: 'b', index: 2, photoHash: text, fileId: text });
      expect(s.g.ops.filter((o) => o.startsWith('write'))).toHaveLength(1);
    }
    const before = JSON.stringify(s.sheet('Uploads').rows);
    expect(() => s.ctx.setCells_(tab, 3, { id: 'x', fileId: 'y' })).toThrow(/side by side/);
    expect(JSON.stringify(s.sheet('Uploads').rows)).toBe(before);
  });
  test('a list, an object or a function in place of text cannot smuggle a formula', () => {
    const s = readyScript();
    for (const v of [['=1+1'], { toString: () => '=1+1' }]) {
      s.ctx.addRows_('Uploads', [{ id: v }]);
      expect(s.rows('Uploads').at(-1).id).toBe('=1+1');
    }
  });
  test('no file but Sheet.gs writes a cell (Code.gs has the v1 path until L3-3)', () => {
    const writes = /\.(appendRow|setValues?|setFormulas?|setFormulaR1C1|setFormulasR1C1|setRichTextValues?|copyTo|copyValuesToRange|setNote|insertCells|moveTo)\s*\(/g;
    const found = gsFiles().filter((f) => gsSource(f).match(writes));
    expect(found).toEqual(['Code.gs', 'Sheet.gs']);
    // Inside Sheet.gs, each of them gets its values from cell_.
    for (const line of gsSource('Sheet.gs').split('\n').filter((l) => l.match(writes))) expect(line).toMatch(/cell_|cells\b|toCells_/);
  });
  test('v1 writes nothing that does not pass safeCell_', () => {
    const lines = gsSource('Code.gs').split('\n').filter((l) => /\.(appendRow|setValues?)\s*\(/.test(l));
    expect(lines.map((l) => l.trim())).toEqual(['sheet.appendRow([', 'sheet.appendRow(row.map(safeCell_)); // every column: T5', 'if (cur === "NEW" || cur === "") cell.setValue("CLAIMED PAID");']);
  });
});

describe('adding rows', () => {
  test('a full tab grows, in rows and in columns', () => {
    const s = readyScript();
    s.sheet('Uploads').maxRows = 2;
    for (let i = 0; i < 5; i++) s.ctx.addRows_('Uploads', [{ id: `a${i}` }, { id: `b${i}` }]);
    expect(s.rows('Uploads')).toHaveLength(10);
    expect(s.sheet('Orders').maxCols).toBeGreaterThanOrEqual(36);
  });
  test('columns the owner adds on the right are left alone', () => {
    const s = readyScript();
    s.sheet('Uploads').rows[0].push('my notes');
    s.ctx.addRows_('Uploads', [{ id: 'a' }]);
    expect(s.rows('Uploads')[0]).toMatchObject({ id: 'a', 'my notes': '' });
  });
  test('a tab with other columns, or no tab, is refused and nothing is written', () => {
    const s = readyScript();
    s.sheet('Uploads').rows[0][1] = 'moved';
    expect(() => s.ctx.addRows_('Uploads', [{ id: 'a' }])).toThrow();
    expect(s.rows('Uploads')).toEqual([]);
    s.g.sheets.length = 0;
    expect(() => s.ctx.addRows_('Uploads', [{ id: 'a' }])).toThrow();
    expect(s.g.sheets).toEqual([]);
  });
  test('an unknown column name is a mistake in the code, not a silent gap', () => {
    const s = readyScript();
    expect(() => s.ctx.addRows_('Uploads', [{ ID: 'a' }])).toThrow();
  });
});

describe('references (B-1)', () => {
  test('TK-YYMMDD-XXXX with the day in India, from the safe letters', () => {
    const s = createScript({ now: Date.parse('2026-01-01T18:30:00Z') }); // 2 January in India
    const refs = Array.from({ length: 500 }, () => s.ctx.newRef_('TK', [], s.g.now));
    for (const r of refs) expect(r).toMatch(/^TK-260102-[A-HJ-NP-Z2-9]{4}$/);
    expect(new Set(refs.map((r) => r.slice(-4)).join('')).size).toBe(32);
  });
  test('a taken reference is not given again', () => {
    const s = createScript();
    const wanted = ['TK-260101-AAAA', 'TK-260101-BBBB'];
    let n = 0;
    s.ctx.randomLetters_ = () => ['AAAA', 'AAAA', 'BBBB'][n++];
    expect(s.ctx.newRef_('TK', [wanted[0]], s.g.now)).toBe(wanted[1]);
    s.ctx.randomLetters_ = () => 'AAAA';
    expect(() => s.ctx.newRef_('TK', [wanted[0]], s.g.now)).toThrow();
  });
});

const TABS = ['Orders', 'OrderItems', 'Customers', 'Requests', 'Reviews', 'Uploads', 'Settings', 'Publish log', 'Log', 'PriceList'];

describe('migrate and reset on the test Sheet', () => {
  test('migrate makes every tab with the columns of LLD-06 section 4', () => {
    const s = createScript();
    s.ctx.migrateTestSheet();
    expect(s.g.sheets.map((t) => t.name)).toEqual(TABS);
    const doc = readFileSync('docs/v2/architecture/lld/LLD-06-BACKEND.md', 'utf8');
    expect(s.sheet('Publish log').rows).toEqual([['time', 'version', 'snapshot', 'result']]);
    for (const tab of TABS) {
      const row = doc.split('\n').find((l) => new RegExp(`^\\| ${tab} +\\|`).test(l) && l.includes('\u00b7'));
      const columns = row.split('|')[2].replace(/\*\*/g, '').split('\u00b7').map((c) => c.trim().split(' (')[0]);
      expect(s.sheet(tab).rows, tab).toEqual([columns]);
    }
    expect(s.sheet('PriceList').hidden).toBe(true);
    expect(s.g.timeZone).toBe('Asia/Kolkata');
  });
  test('the v1 Orders tab becomes an archive tab with its rows, formulas as text, and v1 orders go to their own tab', () => {
    const s = createScript({ props: { ...SETUP, NOTIFY_EMAIL: 'owner (fake)' } });
    const order = (ref) => ({ ref, items: [{ slug: 'a', name: 'A', price: 1, qty: 1 }], subtotal: 1, payable: 1, customer: { name: 'Sample Customer', phone: '9000000001', address: '1 Sample Street', pincode: '110001', note: '=1+1' } });
    s.post(order('TK-0101-AAAA'));
    s.ctx.migrateTestSheet();
    const archive = s.g.sheets.find((t) => /^Orders archive /.test(t.name));
    expect(s.rows(archive.name)[0]).toMatchObject({ 'Order Ref': 'TK-0101-AAAA', Note: '=1+1' });
    expect(s.rows('Orders')).toEqual([]);
    expect(s.post(order('TK-0101-BBBB'))).toEqual({ ok: true });
    expect(s.rows('Orders')).toEqual([]);
    expect(s.rows('Orders v1').map((r) => r['Order Ref'])).toEqual(['TK-0101-BBBB']);
    expect(s.post({ action: 'claim-paid', ref: 'TK-0101-BBBB' })).toEqual({ ok: true });
    expect(s.rows('Orders v1')[0].Status).toBe('CLAIMED PAID');
    s.ctx.migrateTestSheet();
    expect(s.rows('Orders v1')).toHaveLength(1);
  });
  test('a second migrate changes nothing', () => {
    const s = readyScript();
    s.ctx.addRows_('Uploads', [{ id: 'a' }]);
    s.g.ops.length = 0;
    const before = JSON.stringify(s.g.sheets);
    s.ctx.migrateTestSheet();
    expect(JSON.stringify(s.g.sheets)).toBe(before);
    expect(s.g.ops.filter((o) => !/^(read|lock|unlock|flush)/.test(o))).toEqual([]);
  });
  test('reset empties every tab and keeps the old rows in archive tabs, also twice in one minute', () => {
    const s = readyScript();
    for (const id of ['first', 'second']) {
      s.ctx.addRows_('Uploads', [{ id }]);
      s.ctx.resetTestSheet();
      expect(s.rows('Uploads')).toEqual([]);
    }
    const archives = s.g.sheets.filter((t) => t.name.startsWith('Uploads archive '));
    expect(archives.flatMap((t) => s.rows(t.name).map((r) => r.id))).toEqual(['first', 'second']);
    expect(s.g.sheets.filter((t) => TABS.includes(t.name))).toHaveLength(TABS.length);
    expect(s.g.sheets.some((t) => t.name.startsWith('Reviews archive '))).toBe(false); // nothing in it
  });
  test('R-44: refused on anything but the test Sheet with ENV test, and nothing changes', () => {
    const bad = [
      { ENV: undefined }, { ENV: 'production' }, { ENV: 'testing' }, { ENV: 'te st' }, { ENV: '' },
      { TEST_SHEET_ID: undefined }, { TEST_SHEET_ID: '' }, { TEST_SHEET_ID: `${TEST_SHEET} ` }, { TEST_SHEET_ID: 'other' },
    ];
    for (const change of bad) {
      const props = { ...SETUP, ...change };
      for (const k of Object.keys(change)) if (change[k] === undefined) delete props[k];
      const s = createScript({ props });
      s.seed('Orders', { Timestamp: 'x', 'Order Ref': 'TK-0101-AAAA' });
      for (const run of ['migrateTestSheet', 'resetTestSheet']) {
        expect(() => s.ctx[run](), JSON.stringify(change)).toThrow(/test Sheet/);
        expect(s.g.ops.filter((o) => !o.startsWith('read'))).toEqual([]);
      }
    }
    for (const ENV of ['Test', ' test ', 'TEST']) expect(() => createScript({ props: { ...SETUP, ENV } }).ctx.migrateTestSheet()).not.toThrow();
    const other = createScript({ sheetId: 'real-sheet' });
    expect(() => other.ctx.migrateTestSheet()).toThrow(/test Sheet/);
    expect(other.g.sheets).toEqual([]);
  });
});

test('"Take orders" refuses a short secret and every example secret of this repository', () => {
  const good = { PAY_TOKEN_SECRET: 'k'.repeat(43), BUILD_TOKEN: 'b'.repeat(43) };
  const read = (f) => readFileSync(f, 'utf8');
  const fake = read('scripts/uat/fake-apps-script.mjs');
  const inFake = ['PAY_TOKEN_SECRET', 'BUILD_TOKEN'].map((n) => [n, fake.match(new RegExp(`${n}: '([^']+)'`))[1]]);
  const inExamples = [...read('tests/contracts/site.export.json').matchAll(/"buildToken": "([^"]+)"/g)].map((m) => ['BUILD_TOKEN', m[1]]);
  expect(inExamples.length).toBeGreaterThan(1);
  const bad = [...inFake, ...inExamples, ['PAY_TOKEN_SECRET', SETUP.PAY_TOKEN_SECRET], ['BUILD_TOKEN', SETUP.BUILD_TOKEN], ['PAY_TOKEN_SECRET', 'k'.repeat(31)], ['PAY_TOKEN_SECRET', '']];
  for (const [name, value] of bad) {
    const s = createScript({ props: { ...SETUP, ...good, ORDERS_OPEN: 'false', [name]: value } });
    expect(() => s.ctx.openOrders(), `${name} ${value}`).toThrow(name);
    expect(s.g.props.ORDERS_OPEN).toBe('false');
  }
  const s = createScript({ props: { ...SETUP, ...good, ORDERS_OPEN: 'false' } });
  s.ctx.openOrders();
  expect(s.g.props.ORDERS_OPEN).toBe('true');
});

test('one place takes the lock, and flushes before anything is read', () => {
  // Code.gs has the v1 path until L3-3, with a lock and a flush of its own.
  expect(gsFiles().filter((f) => gsSource(f).includes('LockService'))).toEqual(['Code.gs', 'Sheet.gs']);
  const s = readyScript();
  const reads = [];
  s.ctx.migrateTestSheet();
  expect(s.g.ops.slice(0, 2)).toEqual(['lock', 'flush']);
  s.g.fail.flush = () => { throw new Error('Google is away'); };
  expect(() => s.ctx.inLock_(1000, () => reads.push('work'))).toThrow();
  expect([reads, s.g.locked]).toEqual([[], false]);
});

test('R-42: the script asks for these permissions and no other', () => {
  const manifest = JSON.parse(readFileSync('apps-script/appsscript.json', 'utf8'));
  const scope = (n) => `https://www.googleapis.com/auth/${n}`;
  expect(manifest.oauthScopes.sort()).toEqual([scope('drive.file'), scope('script.external_request'), scope('script.scriptapp'), scope('script.send_mail'), scope('spreadsheets.currentonly')]);
  expect(manifest).toMatchObject({ timeZone: 'Asia/Kolkata', runtimeVersion: 'V8', webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' } });
  // Google's own Drive service: the only one that works with drive.file. No library of anybody.
  expect(manifest.dependencies).toEqual({ enabledAdvancedServices: [{ userSymbol: 'Drive', serviceId: 'drive', version: 'v3' }] });
});

test('R-16: the menu switches ORDERS_OPEN, exactly to true or false', () => {
  const s = createScript();
  s.ctx.onOpen();
  const names = s.g.menu.map(([, f]) => f);
  for (const f of names) expect(typeof s.ctx[f]).toBe('function');
  s.ctx.closeOrders();
  expect(s.g.props.ORDERS_OPEN).toBe('false');
  expect(s.g.toasts.at(-1)).toMatch(/old checkout still takes orders.*V1_ENABLED/);
  s.ctx.V1_ENABLED = false;
  s.ctx.closeOrders();
  expect(s.g.toasts.at(-1)).not.toMatch(/old checkout/);
  s.g.props.PAY_TOKEN_SECRET = 'k'.repeat(43);
  s.g.props.BUILD_TOKEN = 'k'.repeat(43);
  s.ctx.openOrders();
  expect(s.g.props.ORDERS_OPEN).toBe('true');
  expect(names).toEqual(expect.arrayContaining(['openOrders', 'closeOrders', 'migrateTestSheet', 'resetTestSheet']));
});

describe('B-5: Sheets asks before a change in a column that is not the owner\'s', () => {
  const free = (s, tab) => {
    const names = s.sheet(tab).rows[0];
    return names.filter((_, i) => !s.g.protections.some((p) => p.tab === tab && p.from <= i + 1 && i + 1 <= p.to && p.rows > 1));
  };
  test('only the columns of the owner are free, every first row is protected, and it is a warning', () => {
    const s = createScript();
    s.ctx.migrateTestSheet();
    expect(free(s, 'Orders')).toEqual(['status', 'courier', 'consignment', 'ownerNotes']);
    expect(free(s, 'Requests')).toEqual(['status']);
    expect(free(s, 'Reviews')).toEqual(['productSlug', 'approved']);
    for (const tab of ['OrderItems', 'Customers', 'Uploads', 'Log', 'PriceList']) expect(free(s, tab), tab).toEqual([]);
    expect(s.g.protections.every((p) => p.warningOnly)).toBe(true);
    for (const tab of ['Orders', 'Requests', 'Reviews', 'Customers'])
      s.sheet(tab).rows[0].forEach((name, i) => expect(s.g.protections.some((p) => p.tab === tab && p.from <= i + 1 && i + 1 <= p.to), name).toBe(true));
  });
  test('a tab that cannot be protected is still made, and the owner is told', () => {
    const s = createScript();
    s.g.fail.protect = (tab) => { if (tab === 'Orders') throw new Error('Google is away'); };
    s.ctx.migrateTestSheet();
    expect(s.g.sheets.map((t) => t.name)).toEqual(TABS);
    expect(s.g.toasts.at(-1)).toMatch(/Not protected.*: Orders\./);
  });
});
