// Attack on the weekly backup (ROB-1): the file is opened with a reader of its own (zip and XML below, nothing
// of the script and nothing of drive-kit), every cell is compared, and runs are killed at each call to Drive.
import { describe, expect, test } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import { PHONE } from '../contracts/load.mjs';
import { HOUR, NOON } from './harness.mjs';
import { asKeeper, choose, probeAll, withDrive } from './drive-kit.mjs';
import { put, shop } from './owner-kit.mjs';

const DAY = 24 * HOUR;

/* ------------------------------ A reader of its own ------------------------------ */

/** name -> bytes, from the local headers, one after the other. */
function zipEntries(bytes) {
  const out = {};
  for (let at = 0; bytes.readUInt32LE(at) === 0x04034b50; ) {
    const method = bytes.readUInt16LE(at + 8);
    const size = bytes.readUInt32LE(at + 18);
    const nameLength = bytes.readUInt16LE(at + 26);
    const from = at + 30 + nameLength + bytes.readUInt16LE(at + 28);
    const data = bytes.subarray(from, from + size);
    out[bytes.toString('utf8', at + 30, at + 30 + nameLength)] = method === 8 ? inflateRawSync(data) : data;
    at = from + size;
  }
  return out;
}

const NAMED = { lt: '<', gt: '>', quot: '"', amp: '&', apos: "'" };
const decode = (text) => text.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (_, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : NAMED[e]));

/** { tag, attrs, children, text } as an XML reader sees it: line ends are one \n before entities are read. */
function xml(buffer) {
  const source = buffer.toString('utf8').replace(/\r\n?/g, '\n');
  // Signs that XML 1.0 does not allow anywhere: one of them and no program opens the file.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(source)) throw new Error('not well formed: a forbidden sign');
  const root = { children: [], text: '' };
  const stack = [root];
  for (const part of source.match(/<[^>]*>|[^<]+/g)) {
    if (part.startsWith('<?')) continue;
    if (part.startsWith('</')) {
      const open = stack.pop();
      if (open.tag !== part.slice(2, -1)) throw new Error(`not well formed: ${part} closes ${open.tag}`);
    } else if (part.startsWith('<')) {
      const [, tag, rest, empty] = /^<([\w:.-]+)(.*?)(\/?)>$/s.exec(part);
      const node = { tag, attrs: Object.fromEntries([...rest.matchAll(/([\w:.-]+)="([^"]*)"/g)].map((m) => [m[1], decode(m[2])])), children: [], text: '' };
      stack.at(-1).children.push(node);
      if (!empty) stack.push(node);
    } else {
      if (part.includes('&') && /&(?!#x?[0-9a-fA-F]+;|\w+;)/.test(part)) throw new Error('not well formed: a bare &');
      stack.at(-1).text += decode(part);
    }
  }
  if (stack.length !== 1) throw new Error('not well formed: a tag stays open');
  return root.children[0];
}

const child = (node, tag) => node.children.find((c) => c.tag === tag);
const place = (letters) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
/** Spreadsheet programs read _x000D_ in a text of the file as that sign (ST_Xstring of the file format). */
const xstring = (text) => text.replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

/** { tab name: rows of cells { kind, value } } */
function openBackup(bytes) {
  const parts = zipEntries(bytes);
  expect(Object.keys(parts)).toContain('[Content_Types].xml');
  const links = Object.fromEntries(xml(parts['xl/_rels/workbook.xml.rels']).children.map((r) => [r.attrs.Id, r.attrs.Target]));
  return Object.fromEntries(child(xml(parts['xl/workbook.xml']), 'sheets').children.map((sheet) => {
    const rows = [];
    for (const row of child(xml(parts[`xl/${links[sheet.attrs['r:id']]}`]), 'sheetData').children) {
      const cells = [];
      for (const c of row.children) {
        const [, letters, number] = /^([A-Z]+)(\d+)$/.exec(c.attrs.r);
        expect(number).toBe(row.attrs.r);
        const value = c.attrs.t === 'inlineStr' ? xstring(child(child(c, 'is'), 't').text) : Number(child(c, 'v').text);
        cells[place(letters)] = c.attrs.t === 'b' ? { kind: 'bool', value: value === 1 } : c.attrs.s === '1' ? { kind: 'date', value } : { kind: c.attrs.t ? 'text' : 'number', value };
      }
      rows[Number(row.attrs.r) - 1] = cells;
    }
    return [sheet.attrs.name, rows];
  }));
}

/** Every cell of the Sheet against the file. Gives what differs. */
function differences(s, book) {
  const off = [];
  for (const tab of s.g.sheets.filter((t) => !/^(Log|PriceList)/.test(t.name))) {
    const rows = book[tab.name];
    if (!rows) { off.push(`${tab.name} is not in the file`); continue; }
    const height = Math.max(tab.rows.length, rows.length);
    for (let r = 0; r < height; r++) {
      const width = Math.max(tab.rows[r]?.length ?? 0, rows[r]?.length ?? 0);
      for (let c = 0; c < width; c++) {
        const was = tab.rows[r]?.[c] ?? '';
        const is = rows[r]?.[c];
        const where = `${tab.name} r${r + 1}c${c + 1}`;
        if (was === '') { if (is) off.push(`${where}: empty in the Sheet, ${JSON.stringify(is)} in the file`); continue; }
        if (Object.prototype.toString.call(was) === '[object Date]') {
          const back = is?.kind === 'date' ? Math.round((is.value - 25569) * DAY - 5.5 * HOUR) : NaN;
          if (!(Math.abs(back - was.getTime()) <= 1)) off.push(`${where}: time ${was.toISOString()} is ${JSON.stringify(is)}`);
          continue;
        }
        const kind = typeof was === 'number' ? 'number' : typeof was === 'boolean' ? 'bool' : 'text';
        if (is?.kind !== kind || is.value !== was) off.push(`${where}: ${JSON.stringify(was).slice(0, 60)} is ${JSON.stringify(is)?.slice(0, 80)}`);
      }
    }
  }
  return off;
}

/* ------------------------------ C: every cell ------------------------------ */

const away = () => { throw new Error('zebra: Google is away'); };
const files = (s) => s.g.drive.filter((f) => f.bytes);
const ready = (props) => asKeeper(put(put(withDrive(shop({ LAST_BACKUP: '', ...props })), 'TK-260101-AAAA'), 'TK-260101-BBBB'));

const ODD = [
  '\u20b9519 paid', '\u{1f9f6}\u{1f468}\u200d\u{1f469}\u200d\u{1f467} \u2764\ufe0f', '\u0928\u092e\u0938\u094d\u0924\u0947, \u0927\u093e\u0917\u093e \u0915\u0932\u093e', 'one\ntwo\n\nfour', 'win\r\nline', 'a\rb', '\ttab\t',
  '=1+1', '=HYPERLINK("x","y")', '+91 text', '0012', '00', '1/2', '2026-01-31', 'TRUE', '6.00E+11', "'quoted", '  spaced  ', ' ', '\n',
  'a & b < c > "d" &amp; &#13; ]]> <row r="9"> </t></is></c>', 'z'.repeat(49_000), '\u{10FFFD} end', '\u2028\u2029', '\u00a0nbsp', '%0A', 'x\u0085y',
];

test('every cell of the file is the cell of the Sheet: text, numbers, times, yes and no, empty ones', () => {
  const s = ready();
  s.addSheet('Old orders');
  s.sheet('Old orders').rows = [
    ['text', 'number', 'time', 'bool', 'empty'],
    ...ODD.map((t, i) => [t, [0, -5, 0.1 + 0.2, 600112345678, 1e21, 5e-7, 123456789012345][i % 7], s.date(new Date(Date.parse('2026-03-01T00:00:00.000Z') + i * 1234567).toISOString()), i % 2 === 0, '']),
    [],
    ['after a gap', '', '', '', 'last column'],
  ];
  s.setCell('Orders', 0, 'note', ODD.join('\n').slice(0, 2000));
  s.setCell('Orders', 0, 'giftMessage', '=1+1');
  s.setCell('Orders', 1, 'note', '0012');
  s.seed('Uploads', { id: 'RQ-260101-AAAA', index: 0, createdAt: s.date('2026-01-01T00:00:00.001Z'), photoHash: '-_x', fileId: '' });
  expect(choose(s, 'backUpNow')).toMatch(/^The backup is made and checked/);
  expect(differences(s, openBackup(files(s)[0].bytes))).toEqual([]);
});

/* The file format reads _x0041_ as the letter A. A text that holds this by itself has to be written _x005F_x0041_. */
test.fails('Nit, fails today: a note with _x000D_ or _x0041_ in it comes back as it was typed', () => {
  const s = ready();
  s.setCell('Orders', 0, 'note', 'code_x0041_and_x000D_end');
  choose(s, 'backUpNow');
  expect(differences(s, openBackup(files(s)[0].bytes))).toEqual([]);
});

/* ------------------------------ C: killed at each call to Drive ------------------------------ */

/** Google stops a run without telling the script: from the n-th Drive call on, nothing works any more. */
function killedAt(s, n, when) {
  const p = probeAll(s);
  let seen = 0;
  let dead = false;
  const at = { call: null };
  p.hook = (c) => {
    if (dead) throw new Error('the run is over');
    if (!c.name.startsWith('Drive.') || c.when !== when || ++seen !== n) return;
    dead = true;
    at.call = c.name;
    throw new Error('the run is over');
  };
  return Object.assign(at, { revive: () => { dead = false; p.hook = null; } });
}

test('a run killed before or after any Drive call leaves the good backup, and the next nights tidy up', () => {
  const seenCalls = [];
  for (let n = 1; n <= 8; n++) {
    for (const when of ['before', 'after']) {
      const s = ready();
      choose(s, 'backUpNow'); // the good one of before
      s.g.now += 60 * DAY; // old enough to be removed by the next good one, so removing happens too
      const good = files(s)[0].name;
      const kill = killedAt(s, n, when);
      try { s.ctx.backUpWeekly_(); } catch { /* Google ends the run */ }
      kill.revive();
      if (!kill.call) continue;
      seenCalls.push(`${kill.call} ${when}`);
      const names = files(s).map((f) => f.name);
      const whole = names.filter((x) => !x.includes('(not checked)'));
      expect(whole.length, `${kill.call} ${when}: ${names}`).toBeGreaterThan(0);
      // The old one only goes when a newer checked one is there.
      if (!names.includes(good)) expect(whole.length, `${kill.call} ${when}`).toBeGreaterThan(0);
      for (const f of files(s).filter((x) => !x.name.includes('(not checked)'))) openBackup(f.bytes);
      s.g.now += 2 * DAY;
      s.clearCache();
      s.ctx.backUpWeekly_();
      s.g.now += 7 * DAY;
      s.ctx.backUpWeekly_();
      expect(files(s).filter((f) => f.name.includes('(not checked)')), `${kill.call} ${when}`).toEqual([]);
      expect(files(s).length, `${kill.call} ${when}`).toBeGreaterThan(0);
      expect(s.g.drive.filter((f) => !f.bytes).length, `folders after ${kill.call} ${when}`).toBe(1);
    }
  }
  expect([...new Set(seenCalls.map((c) => c.split(' ')[0]))].sort()).toEqual(['Drive.Files.create', 'Drive.Files.get', 'Drive.Files.list', 'Drive.Files.remove', 'Drive.Files.update']);
});

/* ------------------------------ C: a damaged Sheet ------------------------------ */

/** Days 1 to `days` with the two jobs. `on[day]` runs at noon. Gives the mails and the backups of each day. */
function live(s, days, on) {
  const seen = [];
  for (let day = 1; day <= days; day++) {
    s.g.now = NOON + day * DAY - 3 * HOUR;
    s.clearCache();
    s.g.quota = 100;
    const mails = s.g.mail.length;
    try { s.ctx.dailyJob(); } catch { /* Google tells the account that set up the job */ }
    seen[day] = s.g.mail.slice(mails).map((m) => m[2]).join('\n');
    s.g.now = NOON + day * DAY;
    on[day]?.();
    s.g.now = NOON + day * DAY + 11.5 * HOUR;
    s.g.quota = 100;
    try { s.ctx.nightlyJob(); } catch { /* the same */ }
    on[`night ${day}`]?.();
  }
  return seen;
}
const holds = (file, column, value) => {
  const [head, ...rows] = openBackup(file.bytes).Orders;
  const c = head.findIndex((h) => h?.value === column);
  return rows.some((r) => r?.[c]?.value === value);
};
const WARNS = 'fewer orders than a backup';

describe('how long a good copy can be had after damage, and what the morning email says', () => {
  const damaged = (damage, column = 'name', value = 'Sample Customer') => {
    const s = ready({ OWNER_EMAIL: 'owner (fake)' });
    for (let i = 0; i < 6; i++) put(s, `TK-260101-C${i}AA`);
    const good = [];
    const mails = live(s, 80, {
      20: () => damage(s),
      ...Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`night ${i + 1}`, () => { good[i + 1] = files(s).some((f) => holds(f, column, value)); }])),
    });
    return { s, mails, lastGood: good.lastIndexOf(true), warned: mails.map((m, d) => (m?.includes(WARNS) ? d : 0)).filter(Boolean) };
  };

  test('measured: rows deleted on day 20 are named for about a week only, and the last copy with them goes within 55 days', () => {
    const r = damaged((s) => s.sheet('Orders').rows.splice(1, 3), 'ref', 'TK-260101-AAAA');
    process.stdout.write(`\nDAMAGE delete 3 rows on day 20: warned days ${r.warned[0]} to ${r.warned.at(-1)}, last day with a copy that has them ${r.lastGood}\n`);
    expect(r.warned[0]).toBe(21);
    expect(r.warned.at(-1)).toBeLessThanOrEqual(34);
    expect(r.lastGood).toBeLessThanOrEqual(20 + 55);
  });

  test('measured: names emptied on day 20 (no row gone) are never said, and the last good copy goes within 55 days', () => {
    const r = damaged((s) => {
      const t = s.sheet('Orders');
      const c = t.rows[0].indexOf('name');
      for (const row of t.rows.slice(1)) row[c] = '';
      for (const n of ['Customers']) for (const row of s.sheet(n).rows.slice(1)) row[1] = '';
    });
    process.stdout.write(`DAMAGE empty all names on day 20: warned days [${r.warned}], last day with a good copy ${r.lastGood}\n`);
    expect(r.warned).toEqual([]);
    expect(r.lastGood).toBeGreaterThanOrEqual(20 + 47);
    expect(r.lastGood).toBeLessThanOrEqual(20 + 55);
    // No email after the damage says anything about a backup, also not before the last good one goes.
    expect(r.mails.slice(21).join('\n')).not.toMatch(/backup/i);
  });

  test('measured: one deleted order is hidden by one new order of the same day', () => {
    const r = damaged((s) => {
      s.sheet('Orders').rows.splice(1, 1);
      put(s, 'TK-260121-NEWW', { createdAt: s.date(new Date(s.g.now).toISOString()), statusAt: s.date(new Date(s.g.now).toISOString()) });
    });
    process.stdout.write(`DAMAGE delete 1 order, 1 new one the same day: warned days [${r.warned}]\n`);
    expect(r.warned).toEqual([]);
  });

  test('measured: when backups failed for 55 days, "Back up now" on a damaged Sheet removes the only copy from before', () => {
    const s = ready();
    choose(s, 'backUpNow');
    s.g.now += 56 * DAY; // Drive full, or the triggers gone: no newer good one
    s.sheet('Orders').rows.splice(1);
    const before = files(s).map((f) => f.name);
    choose(s, 'backUpNow'); // step 4 of "Bring back everything" in the README
    const after = files(s).map((f) => f.name);
    process.stdout.write(`DAMAGE after 56 days without a backup: before ${before.length} file, after Back up now the old one is ${after.includes(before[0]) ? 'there' : 'GONE'}\n`);
    expect(after.includes(before[0])).toBe(false);
  });
});
