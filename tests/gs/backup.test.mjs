// The weekly backup (ROB-1, R-58, R-39): made, read back, old ones removed only after that, and the warning.
import { describe, expect, test } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { HOUR, NOON } from './harness.mjs';
import { asKeeper, choose, unzipped, withDrive } from './drive-kit.mjs';
import { all, at, DAY, ME, NEXT, put, shop, start } from './owner-kit.mjs';

const WEEK = 7 * DAY;
const away = () => { throw new Error('zebra: Google is away'); };
const files = (s) => s.g.drive.filter((f) => f.bytes);
const names = (s) => files(s).map((f) => f.name);
const NAME = /^Tantu Kala backup \(test\) \d{4}-\d\d-\d\d \d{4}\.xlsx$/;
const ready = (props) => asKeeper(put(put(withDrive(shop({ LAST_BACKUP: '', ...props })), ME), NEXT));
const night = (s) => { try { s.ctx.nightlyJob(); return 'OK'; } catch (err) { return err.message; } };

const plain = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#13;/g, '\r').replace(/&amp;/g, '&');
const place = (letters) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
/** { tab: rows } of a backup. A date comes back as { day: serial number }. */
function opened(file) {
  const parts = Object.fromEntries(unzipped(file.bytes));
  const links = Object.fromEntries([...parts['xl/_rels/workbook.xml.rels'].matchAll(/Id="(\w+)"[^>]*Target="(worksheets[^"]+)"/g)].map((m) => [m[1], m[2]]));
  return Object.fromEntries([...parts['xl/workbook.xml'].matchAll(/<sheet name="([^"]*)"[^>]*r:id="(\w+)"/g)].map(([, name, id]) => {
    const rows = [...parts[`xl/${links[id]}`].matchAll(/<row r="(\d+)">(.*?)<\/row>/gs)].map(([, , cells]) => {
      const row = [];
      for (const [, col, more, body] of cells.matchAll(/<c r="([A-Z]+)\d+"([^>]*)>(.*?)<\/c>/gs)) {
        const text = /<t xml:space="preserve">(.*)<\/t>/s.exec(body)?.[1];
        const v = text === undefined ? Number(/<v>(.*)<\/v>/.exec(body)[1]) : plain(text);
        row[place(col)] = more.includes('t="b"') ? v === 1 : more.includes('s="1"') ? { day: v } : v;
      }
      return row;
    });
    return [plain(name), rows];
  }));
}
const serial = (d) => (d.getTime() + 5.5 * HOUR) / DAY + 25569;

describe('a backup holds the Sheet', () => {
  test('every cell of every tab, with its kind: number, yes or no, time, and text exactly as typed', () => {
    const s = ready();
    const odd = ['=1+1', '0012', '1/2', 'a & b < c > "d"', ' two\nlines ', 'cr\rhere', '\u0928\u092e\u0938\u094d\u0924\u0947 \u{1f9f6}', ']]>', '&amp;', 'TRUE'];
    odd.forEach((note, i) => put(s, `TK-260101-ZZ${String.fromCharCode(65 + i)}A`, { note, giftWrap: i % 2 === 0 }));
    s.seed('Orders v1', { 'Order Ref': 'TK-0101-AAAA', Phone: `0${PHONE}` });
    expect(choose(s, 'backUpNow')).toMatch(/^The backup is made and checked/);
    const book = opened(files(s)[0]);
    for (const tab of s.g.sheets.filter((t) => !['Log', 'PriceList'].includes(t.name))) {
      const wide = Math.max(...tab.rows.map((r) => r.length));
      expect(book[tab.name], tab.name).toHaveLength(tab.rows.length);
      tab.rows.forEach((row, r) => {
        for (let c = 0; c < wide; c++) {
          const was = row[c] ?? '';
          const is = book[tab.name][r][c] ?? '';
          if (Object.prototype.toString.call(was) === '[object Date]') expect(is.day).toBeCloseTo(serial(was), 7);
          else expect(is).toBe(was);
        }
      });
    }
  });
  test('signs that a file of this kind cannot hold do not make it unreadable', () => {
    const s = ready();
    s.setCell('Orders', 0, 'note', 'a\u0000b\u000bc\ud800d\uffffe');
    choose(s, 'backUpNow');
    const { Orders } = opened(files(s)[0]);
    expect(Orders[1][13]).toBe('abcde');
  });
  test('tabs with long names, or names that differ late, all get a name of their own of at most 31 signs', () => {
    const s = ready();
    for (const n of ['OrderItems archive 2026-01-01 1200', 'OrderItems archive 2026-01-01 1201', 'a/b:c*[d]?\\', "it's"]) s.seed(n, { x: n });
    choose(s, 'backUpNow');
    const book = opened(files(s)[0]);
    const tabs = Object.keys(book);
    expect(tabs).toHaveLength(s.g.sheets.length - 2);
    for (const t of tabs) expect(t).toMatch(/^[^'[\]:*?/\\](?:[^[\]:*?/\\]{0,29}[^'[\]:*?/\\])?$/);
    expect(Object.values(book).filter((rows) => /archive/.test(rows[1]?.[0])).map((rows) => rows[1][0])).toHaveLength(2);
  });
  test('Log and PriceList are left out, their archives too: a flood in Log cannot stop the backup', () => {
    const s = ready();
    s.seed('Log archive 2026-01-01 1200', { time: 'x' });
    choose(s, 'backUpNow');
    expect(Object.keys(opened(files(s)[0])).filter((n) => /^(Log|PriceList)/.test(n))).toEqual([]);
    expect(s.g.ops.filter((o) => /^read (Log|PriceList)/.test(o))).toEqual(['read Log']); // the first row, for its own line
  });
  test('a first row that was changed does not stop it, and nothing in the Sheet is written', () => {
    const s = ready();
    s.sheet('Orders').rows[0][3] = 'moved';
    const before = all(s);
    expect(choose(s, 'backUpNow')).toMatch(/^The backup is made/);
    s.sheet('Log').rows.splice(1);
    expect(all(s)).toBe(before);
  });
  test('each order in the copy has its pieces, also one that comes in while the tabs are read', () => {
    const s = ready();
    const read = [];
    s.g.fail.read = (tab) => { if (read.push(tab) === 2) put(s, 'TK-260101-CCCC'); };
    choose(s, 'backUpNow');
    expect(read[0]).toBe('Orders');
    expect(s.rows('Orders')).toHaveLength(3);
    const book = opened(files(s)[0]);
    const withItems = book.OrderItems.slice(1).map((r) => r[0]);
    for (const [ref] of book.Orders.slice(1)) expect(withItems).toContain(ref);
  });
});

test('the cells of the file, put into a new Sheet with their kind, work as before (pasting at Google is a step for the test Sheet)', () => {
  const s = ready();
  choose(s, 'backUpNow');
  const book = opened(files(s)[0]);
  const fresh = withDrive(shop());
  const back = (v) => (v?.day === undefined ? (v ?? '') : fresh.date(new Date(Math.round((v.day - 25569) * DAY - 5.5 * HOUR)).toISOString()));
  for (const [tab, rows] of Object.entries(book)) fresh.sheet(tab).rows = rows.map((r) => Array.from(r, back));
  for (const tab of Object.keys(book)) expect(JSON.stringify(fresh.rows(tab)), tab).toBe(JSON.stringify(s.rows(tab)));
  expect(start(fresh, 'markPaid', ME, '600112345678')).toMatch(/is Paid/);
  expect(night(fresh)).toBe('OK');
  expect(fresh.g.mail).toEqual([]);
});

describe('R-39: private, and only what the script may do', () => {
  test('one folder, one file in it, and the name says when it was made', () => {
    const s = ready();
    choose(s, 'backUpNow');
    choose(s, 'backUpNow');
    const folders = s.g.drive.filter((f) => !f.bytes);
    expect(folders.map((f) => f.name)).toEqual(['Tantu Kala backups (test)']);
    expect(files(s).map((f) => f.parents)).toEqual([[folders[0].id], [folders[0].id]]);
    for (const n of names(s)) expect(n).toMatch(NAME);
    expect(names(s)[0]).toContain('2026-01-01 1200');
  });
  test('Log says that it ran, and nothing of a customer', () => {
    const s = ready();
    choose(s, 'backUpNow');
    expect(s.rows('Log')).toEqual([expect.objectContaining({ action: 'backup', code: 'OK' })]);
  });
});

describe('R-58: old ones go only after the new one is good', () => {
  test('ten weeks of nights leave the 8 newest', () => {
    const s = ready();
    const made = [];
    for (let i = 0; i < 10; i++) {
      s.g.now = NOON + i * WEEK;
      expect(night(s)).toBe('OK');
      made.push(names(s).at(-1));
    }
    expect(names(s)).toEqual(made.slice(-8));
  });
  test('Back up now removes nothing, however old: the next night does', () => {
    const s = ready();
    choose(s, 'backUpNow');
    s.g.now += 60 * DAY;
    choose(s, 'backUpNow');
    expect(files(s)).toHaveLength(2);
    night(s);
    expect(files(s)).toHaveLength(1);
  });
  test('seven copies of an emptied Orders and the button many times: the good one before them stays', () => {
    const s = ready();
    choose(s, 'backUpNow');
    const good = files(s)[0].id;
    s.sheet('Orders').rows.splice(1);
    for (let i = 1; i <= 7; i++) { s.g.now = NOON + i * WEEK; night(s); }
    for (let i = 0; i < 9; i++) choose(s, 'backUpNow');
    expect(files(s).map((f) => f.id)).toContain(good);
    expect(opened(files(s)[0]).Orders).toHaveLength(3);
    expect(files(s)).toHaveLength(17);
  });
  test('no copy gets older than 56 days while the nights work, also one made by hand between two weekly ones', () => {
    const s = ready();
    for (let day = 0; day < 130; day++) {
      s.g.now = NOON + day * DAY;
      if ([3, 5, 20].includes(day)) choose(s, 'backUpNow');
      s.g.now += 11 * HOUR;
      expect(night(s)).toBe('OK');
      for (const n of names(s)) expect((s.g.now - Date.parse(n.slice(25, 35))) / DAY, `day ${day}: ${n}`).toBeLessThan(57);
    }
    expect(names(s).length).toBeGreaterThanOrEqual(8);
  });
  test('she deleted the newest one by hand: the night does not remove the last one that is left', () => {
    const s = ready();
    choose(s, 'backUpNow');
    s.g.now = NOON + 54 * DAY;
    choose(s, 'backUpNow');
    s.g.drive.splice(s.g.drive.indexOf(files(s)[1]), 1);
    s.g.now += 3 * DAY;
    expect(night(s)).toBe('OK');
    expect(files(s)).toHaveLength(1);
  });
  test('while no new one works, the old ones stay, however old', () => {
    const s = ready();
    choose(s, 'backUpNow');
    s.g.fail['drive create'] = away;
    for (let i = 1; i < 90; i++) { s.g.now = NOON + i * DAY; night(s); }
    expect(files(s)).toHaveLength(1);
  });
  const faults = {
    'the file cannot be made': (s) => { s.g.fail['drive create'] = (n) => /xlsx/.test(n) && away(); },
    'it cannot be read back': (s) => { s.g.fail['drive get'] = away; },
    'it cannot get its name': (s) => { s.g.fail['drive update'] = away; },
    'Drive holds other bytes': (s) => { s.g.fail['drive get'] = (id) => { const f = s.g.drive.find((x) => x.id === id); f.bytes = f.bytes.subarray(0, 100); }; },
    'a row is missing in it': (s) => { const { rowXml_ } = s.ctx; s.ctx.rowXml_ = (row, i) => (i === 1 ? '' : rowXml_(row, i)); },
    'the Sheet cannot be read': (s) => { s.g.fail.read = away; },
  };
  for (const [name, breakIt] of Object.entries(faults)) {
    test(`${name}: no new one, every old one stays, and the window says so`, () => {
      const s = ready();
      for (let i = 0; i < 8; i++) { s.g.now = NOON + i * WEEK; choose(s, 'backUpNow'); }
      const [before, last] = [names(s), s.g.props.LAST_BACKUP];
      s.g.now += WEEK;
      breakIt(s);
      expect(choose(s, 'backUpNow')).toMatch(/^No backup was made.*The earlier ones are still there/s);
      expect(names(s)).toEqual(before);
      expect(s.g.props.LAST_BACKUP).toBe(last);
      expect(JSON.stringify([s.rows('Log'), s.g.dialogs])).not.toContain('zebra');
    });
  }
  test('a file that was left behind unchecked is no backup, and goes a day later', () => {
    const s = ready();
    s.g.fail['drive get'] = away;
    s.g.fail['drive remove'] = away;
    choose(s, 'backUpNow');
    expect(names(s)[0]).toMatch(/\(not checked\)\.xlsx$/);
    s.g.fail = {};
    s.g.now += HOUR;
    choose(s, 'backUpNow');
    expect(names(s)).toHaveLength(2); // it can be of a run that is still at work
    s.g.now += 2 * DAY;
    night(s);
    expect(names(s).filter((n) => /not checked/.test(n))).toEqual([]);
  });
  test('an old one that cannot be removed does not spoil the new one', () => {
    const s = ready();
    choose(s, 'backUpNow');
    s.g.now += 60 * DAY;
    s.g.fail['drive remove'] = away;
    expect(night(s)).toBe('OK');
    expect(files(s)).toHaveLength(2);
    s.g.fail = {};
    s.g.now += DAY;
    night(s);
    expect(files(s)).toHaveLength(1);
  });
  test('other files are never removed: photos, a file with another name, a backup of the other copy', () => {
    const s = ready();
    for (const name of ['RQ-260101-AAAA-photo-1.jpg', 'Tantu Kala backup 2020-01-01 1200.xlsx', 'my copy.xlsx', 'Tantu Kala backup (test) old.xlsx'])
      s.g.drive.push({ id: `x${name}`, name, mimeType: /jpg/.test(name) ? 'image/jpeg' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', parents: ['root'], owner: 'me', trashed: false, bytes: Buffer.from('x') });
    choose(s, 'backUpNow');
    s.g.now += 60 * DAY;
    night(s);
    expect(files(s)).toHaveLength(5);
  });
});

describe('the nightly job makes one a week', () => {
  test('the first night, then every seventh, and a night that failed is made up for on the next', () => {
    const s = ready();
    const nights = [];
    for (let i = 0; i < 24; i++) {
      s.g.now = NOON + i * DAY + 11.5 * HOUR + (i % 3) * 10 * 60_000;
      s.g.fail['drive get'] = i === 14 ? away : undefined;
      const count = files(s).length;
      const end = night(s);
      expect(end === 'OK').toBe(i !== 14);
      if (i === 14) expect(end).toContain('BACKUP_FAILED');
      if (files(s).length > count) nights.push(i);
    }
    expect(nights).toEqual([0, 7, 15, 22]);
  });
  test('a fault in it does not stop the rest of the night', () => {
    const s = ready();
    s.seed('Log', { time: at(-100 * DAY), action: 'old' });
    s.setCell('Orders', 0, 'total', 1);
    s.g.fail['drive create'] = away;
    expect(night(s)).toContain('BACKUP_FAILED');
    expect(s.g.mail).toHaveLength(1);
    expect(s.rows('Log').map((r) => r.action)).not.toContain('old');
  });
  test('an order that comes in after the check of the night is in the copy too', () => {
    const s = ready();
    // The step before the backup finds the Sheet busy, so nothing but the backup itself makes Google look again.
    s.g.fail.unlock = () => { s.g.fail = { 'lock refused': () => put(s, 'TK-260101-CCCC') }; s.g.refuseLock = 1; };
    expect(night(s)).toContain('LOG_FAILED LOCK');
    expect(opened(files(s)[0]).Orders.map((r) => r[0])).toContain('TK-260101-CCCC');
  });
  test('a time in LAST_BACKUP that cannot be right counts as none', () => {
    for (const LAST_BACKUP of ['zebra', new Date(NOON + 90 * DAY).toISOString()]) {
      const s = ready({ LAST_BACKUP });
      night(s);
      expect(files(s), LAST_BACKUP).toHaveLength(1);
    }
  });
});

describe('the morning email warns', () => {
  const mailOf = (s) => { s.g.mail.length = 0; s.ctx.dailyJob(); return s.g.mail[0]?.[2] ?? ''; };
  const quiet = (LAST_BACKUP) => asKeeper(withDrive(shop({ LAST_BACKUP })));
  test('when there was never one, and when the last one is more than 8 days old', () => {
    expect(mailOf(quiet(''))).toMatch(/No good backup.*\n- There is none yet/);
    expect(mailOf(quiet(at(-8 * DAY - HOUR).toISOString()))).toMatch(/No good backup.*\n- The last one is of 2025-12-24/);
    expect(mailOf(quiet(at(-8 * DAY + HOUR).toISOString()))).toBe('');
  });
  test('each day until there is one', () => {
    const s = quiet('');
    expect(mailOf(s)).toContain('No good backup');
    s.g.now += DAY;
    expect(mailOf(s)).toContain('No good backup');
    choose(s, 'backUpNow');
    s.g.now += DAY;
    expect(mailOf(s)).toBe('');
  });
});

describe('orders that vanish', () => {
  const mailOf = (s) => { s.g.mail.length = 0; s.ctx.dailyJob(); return s.g.mail[0]?.[2] ?? ''; };
  const FELL = /fewer orders than a backup.*\n- 0 now, 2 before/;
  test('since the last backup, and also when the night made one of the emptied tab before the morning came', () => {
    const s = ready();
    choose(s, 'backUpNow');
    s.g.now += DAY;
    mailOf(s); // the new orders
    s.sheet('Orders').rows.splice(1);
    s.g.now += DAY;
    expect(mailOf(s)).toMatch(FELL);
    s.g.now = NOON + 7 * DAY + 11 * HOUR;
    night(s);
    s.g.now += 10 * HOUR;
    expect(mailOf(s)).toMatch(FELL);
    s.g.now += 7 * DAY;
    night(s);
    s.g.now += HOUR;
    expect(mailOf(s)).not.toMatch(/fewer orders/);
  });
  test('they are named, ten at most, with the day of the backup that has them, and no longer when they are back', () => {
    const s = ready();
    for (let i = 10; i < 22; i++) put(s, `TK-260101-AA${i}`.replace(/[01]/g, (d, at) => (at > 9 ? 'XY'[d] : d)));
    choose(s, 'backUpNow');
    const kept = s.sheet('Orders').rows.splice(3);
    s.setCell('Orders', 0, 'ref', 'Zebra Person'); // typed by hand: counted, not named
    s.g.now += DAY;
    const text = mailOf(s);
    expect(text).toMatch(/\n- 2 now, 14 before/);
    expect(text).toMatch(/In the backup of 2026-01-01 and gone now: (?:TK-260101-[A-Z2-9]{4}, ){9}TK-260101-[A-Z2-9]{4} and 3 more/);
    s.setCell('Orders', 0, 'ref', ME);
    s.sheet('Orders').rows.push(...kept);
    s.g.now += DAY;
    expect(mailOf(s)).not.toMatch(/gone now|fewer/);
  });
  test('moved to an archive tab: not gone', () => {
    const s = ready();
    choose(s, 'backUpNow');
    s.addSheet('Orders archive 2026-01-01 1300').rows = [s.sheet('Orders').rows[0], ...s.sheet('Orders').rows.splice(1)];
    s.g.now += DAY;
    expect(mailOf(s)).not.toMatch(/gone now|fewer/);
  });
  test('the properties hold references only, each under 9 KB, also with 5,000 orders', () => {
    const s = ready();
    const [head, first] = s.sheet('Orders').rows;
    const signs = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const ref = (i) => `TK-260101-${[3, 2, 1, 0].map((p) => signs[Math.floor(i / 32 ** p) % 32]).join('')}`;
    s.sheet('Orders').rows = [head, ...Array.from({ length: 5000 }, (_, i) => first.map((v, c) => (c === 0 ? ref(i) : v))), first.map((v, c) => (c === 0 ? 'Zebra Person' : v))];
    s.sheet('Orders').maxRows = 6000;
    choose(s, 'backUpNow');
    const own = Object.entries(s.g.props).filter(([k]) => /BACKUP/.test(k));
    for (const [, v] of own) expect(Buffer.byteLength(v)).toBeLessThan(9 * 1024);
    expect(own.length).toBeLessThan(12);
    expect(JSON.stringify(own)).not.toMatch(/Zebra|Sample|9000000/);
    s.sheet('Orders').rows.splice(1, 1);
    s.sheet('Orders').rows.splice(4000, 1);
    expect(s.ctx.fewerOrdersLines_().join('\n')).toMatch(new RegExp(`gone now: ${ref(0)}, ${ref(4000)}(?![^\n]*more)`));
  });
  test('more orders, or an old LAST_BACKUP without a number: no word', () => {
    const s = ready();
    choose(s, 'backUpNow');
    put(s, 'TK-260101-CCCC');
    s.g.now += DAY;
    expect(mailOf(s)).not.toMatch(/fewer orders/);
    expect(mailOf(withDrive(shop()))).toBe('');
  });
});

test('from an account without the daily jobs: no copy goes into its Drive', () => {
  const s = ready();
  s.g.triggers.length = 0;
  expect(choose(s, 'backUpNow')).toMatch(/^Nothing was changed.*account.*Set up the daily jobs/s);
  expect(s.g.drive).toEqual([]);
});

test('5,000 orders: under 5 MB. The time here says nothing about Google', () => {
  const s = asKeeper(withDrive(shop()));
  const { Orders, OrderItems } = Object.fromEntries(['Orders', 'OrderItems'].map((n) => [n, s.sheet(n)]));
  put(s, ME, { address: '1 Sample Street, Sample Nagar, near the sample temple' });
  const [order, item] = [Orders.rows[1], OrderItems.rows[1]];
  for (let i = 1; i < 5000; i++) {
    Orders.rows.push([`TK-X-${i}`, ...order.slice(1)]);
    OrderItems.rows.push([`TK-X-${i}`, ...item.slice(1)], [`TK-X-${i}`, ...item.slice(1)]);
  }
  Orders.maxRows = OrderItems.maxRows = 10_000;
  const from = performance.now();
  expect(choose(s, 'backUpNow')).toMatch(/Orders 5000/);
  const ms = performance.now() - from;
  console.log(`5,000 orders: ${Math.round(ms)} ms, ${Math.round(files(s)[0].bytes.length / 1024)} KB`);
  expect(files(s)[0].bytes.length).toBeLessThan(5 * 1024 * 1024);
});
