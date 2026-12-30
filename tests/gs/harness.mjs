// Runs all apps-script/*.gs files in Node with stand-ins for Google's services (F-6). It is strict where
// Google is strict: a sheet has edges, a cell without a protecting apostrophe is read as Sheets would read
// it ("1/2" becomes a date, "=1+1" runs), a tab that was read is answered from memory until flush(), a cache value has a size and an age, and nobody may fetch or
// send mail while holding the lock. What Google really does is checked on the test Sheet, see
// work/F-6/handoff.md. Node built-ins only.
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { contract, load } from '../contracts/load.mjs';
import { replyProblems } from '../contracts/guards.mjs';
import { withDrive } from './drive-kit.mjs';

const GS_DIR = new URL('../../apps-script/', import.meta.url);
export const gsFiles = () => readdirSync(GS_DIR).filter((f) => f.endsWith('.gs')).sort();
export const gsSource = (file) => readFileSync(new URL(file, GS_DIR), 'utf8');

/** The clock of every example: 2026-01-01, noon in India. */
export const NOON = Date.parse('2026-01-01T06:30:00.000Z');
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

export const TEST_SHEET = 'fake-test-sheet-id';
/** Every property of the setup list, filled in. No value here is or looks like a real secret. */
export const SETUP = {
  ENV: 'test',
  TEST_SHEET_ID: TEST_SHEET,
  SITE_URL: 'https://shop.example',
  ORDERS_OPEN: 'true',
  REQUESTS_OPEN: 'true',
  PAY_TOKEN_SECRET: 'fake secret for tests only, long',
  BUILD_TOKEN: 'FAKE-build-token-00001',
  LAST_BACKUP: '2026-01-01T00:00:00.000Z', // this morning
};

/** The contract guard on every reply of every test. The empty ok of a hidden field is no real reply. */
function checkReply(contents, reply) {
  let sent = null;
  try { sent = JSON.parse(contents); } catch { /* not JSON: a refusal */ }
  const isMessage = sent !== null && typeof sent === 'object' && !Array.isArray(sent);
  if (reply.ok === true && Object.keys(reply.data).length === 0) return;
  const action = isMessage && typeof sent.action === 'string' && Object.hasOwn(contract.actions, sent.action) ? sent.action : 'order.create';
  const problems = replyProblems(action, reply);
  if (problems.length) throw new Error(`harness: the reply breaks the contract: ${problems.join(', ')}`);
}

const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';

/** How Sheets reads a value that a script writes. */
function toCell(v, makeDate) {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'string') return v;
  if (v.startsWith("'")) return v.slice(1);
  if (v.startsWith('=')) return `#RAN ${v}`;
  if (/^[+-]/.test(v) && Number.isNaN(Number(v))) return `#RAN ${v}`;
  if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(v) || /^\d{4}-\d\d-\d\d$/.test(v)) return makeDate(v);
  if (v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  return v;
}

export function createScript({ props = SETUP, sheetId = TEST_SHEET, now = NOON, files = gsFiles(), sources } = {}) {
  const g = {
    now,
    props: { ...props },
    propReads: [], // every Script Property that was read, by name
    sheets: [], // { name, rows, maxRows, maxCols, hidden }
    cache: new Map(),
    mail: [],
    quota: 100, // emails left today
    toasts: [],
    console: [],
    fetches: [],
    ops: [], // everything that changes something, in order
    site: { code: 200, text: JSON.stringify(load('pricing-feed').feed) }, // or null: cannot be reached
    protections: [], // { tab, from, to, rows, warningOnly }
    triggers: [], // time triggers of this account
    answers: [], // what the owner does in the next dialogs: text for OK, null for Cancel
    dialogs: [], // { kind, title, text, buttons } of every dialog that opened
    active: null, // what is selected: { tab, row, column, rows, columns }
    refuseLock: 0,
    locked: false,
    fail: {}, // name -> function called before the service does its work; it may throw
    html: 0,
    drive: [], // files and folders that this script made: { id, name, mimeType, parents, trashed, bytes }
    driveSaves: 0, // every file and folder ever made, also those that are gone
    timeZone: 'Etc/GMT',
  };
  const op = (name, detail) => {
    g.fail[name]?.(detail);
    g.ops.push(detail === undefined ? name : `${name} ${detail}`);
  };
  const notInLock = (what) => {
    if (g.locked) throw new Error(`harness: ${what} while holding the lock`);
  };

  const ctx = vm.createContext({});
  vm.runInContext(
    `Date = (function (Real, clock) {
       return class Date extends Real {
         constructor(...a) { if (a.length) super(...a); else super(clock()); }
         static now() { return clock(); }
       };
     })(Date, __clock);`,
    Object.assign(ctx, { __clock: () => g.now }),
  );
  // What this run has read: tab -> its rows as they were then, plus the run's own writes. Google may answer
  // from such a memory, so what other runs wrote shows only after flush(). null: no run is going on.
  let memory = null;
  // The Script Properties that this run knows. Google loads the files for each run, so none starts with those of another.
  let known = null;
  const ownRun = (work) => (...a) => {
    const before = [memory, known];
    [memory, known] = [new Map(), {}];
    try { return work(...a); } finally { [memory, known] = before; }
  };
  const makeDate = (v) => vm.runInContext(`new Date(${JSON.stringify(v)})`, ctx);

  const sheetApi = (s) => {
    const inside = (r, c, nr, nc) => {
      if (!(r >= 1 && c >= 1 && nr >= 1 && nc >= 1)) throw new Error('harness: range below 1');
      if (r + nr - 1 > s.maxRows || c + nc - 1 > s.maxCols)
        throw new Error(`harness: range outside the sheet ${s.name}`);
    };
    const filled = (r) => r.some((v) => v !== '' && v !== undefined);
    const seen = () => {
      if (!memory) return s.rows;
      if (!memory.has(s)) memory.set(s, s.rows.map((r) => [...r]));
      return memory.get(s);
    };
    const lastRow = (rows = seen()) => rows.findLastIndex((r) => r && filled(r)) + 1;
    const putIn = (rows, r, c, v) => {
      while (rows.length < r) rows.push([]);
      rows[r - 1][c - 1] = toCell(v, makeDate);
    };
    const put = (r, c, v) => {
      putIn(s.rows, r, c, v);
      if (memory?.has(s)) putIn(memory.get(s), r, c, v);
    };
    const range = (r, c, nr = 1, nc = 1) => {
      inside(r, c, nr, nc);
      const api = {
        getRow: () => r,
        getColumn: () => c,
        getNumRows: () => nr,
        getNumColumns: () => nc,
        getSheet: () => sheetApi(s),
        protect: () => {
          op('protect', s.name);
          const p = { tab: s.name, from: c, to: c + nc - 1, rows: nr, warningOnly: false };
          g.protections.push(p);
          const protection = { setDescription: () => protection, setWarningOnly: (is) => ((p.warningOnly = is), protection) };
          return protection;
        },
        getValues: () => {
          op('read', s.name);
          return Array.from({ length: nr }, (_, i) =>
            Array.from({ length: nc }, (_, j) => seen()[r - 1 + i]?.[c - 1 + j] ?? ''),
          );
        },
        getValue: () => api.getValues()[0][0],
        setValues: (rows) => {
          if (rows.length !== nr || rows.some((x) => x.length !== nc))
            throw new Error('harness: setValues with another size than the range');
          op('write', s.name);
          rows.forEach((row, i) => row.forEach((v, j) => put(r + i, c + j, v)));
          return api;
        },
        setValue: (v) => (op('write', s.name), put(r, c, v), api),
        setNumberFormat: () => (op('format', s.name), api),
        setDataValidation: () => (op('format', s.name), api),
        setFontWeight: () => (op('format', s.name), api),
      };
      return api;
    };
    // A chart on a sheet of its own has a name and no cells.
    if (s.chart) {
      const only = { __sheet: s, getName: () => s.name, getType: () => 'OBJECT' };
      return new Proxy(only, {
        get: (t, k) => {
          if (k in t || typeof k === 'symbol') return t[k];
          throw new Error(`harness: ${String(k)} is not possible on a sheet of the type OBJECT`);
        },
      });
    }
    return {
      __sheet: s,
      getType: () => 'GRID',
      getName: () => s.name,
      setName: (n) => {
        if (g.sheets.some((x) => x !== s && x.name === n)) throw new Error('harness: tab name is taken');
        op('rename', `${s.name} -> ${n}`);
        s.name = n;
      },
      getLastRow: () => lastRow(),
      getLastColumn: () => seen().reduce((m, r) => Math.max(m, r.findLastIndex((v) => v !== '' && v !== undefined) + 1), 0),
      getMaxRows: () => s.maxRows,
      getMaxColumns: () => s.maxCols,
      insertRowsAfter: (_, n) => (op('grow', s.name), void (s.maxRows += n)),
      insertColumnsAfter: (_, n) => (op('grow', s.name), void (s.maxCols += n)),
      appendRow: (values) => {
        op('write', s.name);
        // Google finds the free row itself, in the tab as it is now, not in what this run remembers.
        const r = lastRow(s.rows) + 1;
        s.maxRows = Math.max(s.maxRows, r);
        s.maxCols = Math.max(s.maxCols, values.length);
        const mine = memory?.get(s);
        const own = mine && lastRow(mine) + 1;
        values.forEach((v, j) => {
          putIn(s.rows, r, j + 1, v);
          if (mine) putIn(mine, own, j + 1, v);
        });
      },
      getRange: range,
      deleteRows: (from, n) => {
        if (!(from >= 1 && n >= 1) || from + n - 1 > s.maxRows) throw new Error('harness: rows outside the sheet');
        // Row 1 is frozen in every tab. Google refuses to delete all rows that are not.
        if (from <= 2 && n >= s.maxRows - 1) throw new Error('harness: not possible to delete all non-frozen rows');
        op('delete', s.name);
        s.rows.splice(from - 1, n);
        memory?.get(s)?.splice(from - 1, n);
        s.maxRows -= n;
      },
      isRowHiddenByFilter: (r) => (g.fail.hidden?.(r), (s.filteredOut ?? []).includes(r)),
      getActiveRange: () => {
        const a = g.active;
        return a && a.tab === s.name ? range(a.row, a.column ?? 1, a.rows ?? 1, a.columns ?? 1) : null;
      },
      clearContents: () => (op('clear', s.name), void ((s.rows = []), memory?.delete(s))),
      hideSheet: () => (op('format', s.name), void (s.hidden = true)),
      setFrozenRows: () => op('format', s.name),
    };
  };
  const addSheet = (name) => {
    const s = { name, rows: [], maxRows: 1000, maxCols: 26, hidden: false };
    g.sheets.push(s);
    return s;
  };
  const book = {
    getId: () => sheetId,
    getUrl: () => (g.fail.url?.(), `https://sheet.example/${sheetId}`),
    getSheetByName: (n) => {
      g.fail.open?.(n);
      const s = g.sheets.find((x) => x.name === n);
      return s ? sheetApi(s) : null;
    },
    getActiveSheet: () => sheetApi(g.sheets.find((x) => x.name === g.active?.tab) ?? g.sheets[0]),
    getSheets: () => g.sheets.map(sheetApi),
    insertSheet: (n) => {
      if (g.sheets.some((x) => x.name === n)) throw new Error('harness: tab exists');
      op('insert', n);
      return sheetApi(addSheet(n));
    },
    getSpreadsheetTimeZone: () => g.timeZone,
    setSpreadsheetTimeZone: (z) => (op('format', 'time zone'), void (g.timeZone = z)),
    toast: (text, _title, seconds) => void (g.toasts.push(text), (g.toastSeconds = seconds)),
  };
  const signed = (buf) => [...buf].map((b) => (b > 127 ? b - 256 : b));
  const services = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => {
          g.fail.readProperty?.(k);
          g.propReads.push(k);
          return Object.hasOwn(g.props, k) ? g.props[k] : null;
        },
        setProperty: (k, v) => (op('property', k), void (g.props[k] = String(v))),
        setProperties: (all) => {
          op('property', Object.keys(all).join(' '));
          for (const [k, v] of Object.entries(all)) {
            if (Buffer.byteLength(String(v)) > 9 * 1024) throw new Error('harness: a property holds 9 KB');
            g.props[k] = String(v);
          }
        },
      }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => book,
      SheetType: { GRID: 'GRID', OBJECT: 'OBJECT', DATASOURCE: 'DATASOURCE' },
      flush: () => (op('flush'), memory?.clear()),
      newDataValidation: () => {
        const b = { requireValueInList: () => b, setAllowInvalid: () => b, build: () => ({}) };
        return b;
      },
      getUi: () => {
        const menu = { items: [], addItem: (t, f) => (menu.items.push([t, f]), menu), addSeparator: () => menu, addToUi: () => void (g.menu = menu.items) };
        // A dialog waits for the owner. Google lets go of a lock meanwhile, so holding one is a mistake.
        const open = (kind, a) => {
          notInLock('dialog');
          if (!g.canAsk) throw new Error('harness: no dialogs in a run that nobody started in the Sheet');
          g.fail.dialog?.(kind);
          const buttons = Object.values(ButtonSet).includes(a.at(-1)) ? a.at(-1) : null;
          const [title, text] = buttons ? a.slice(0, -1) : a;
          g.dialogs.push({ kind, title: text === undefined ? '' : title, text: text ?? title, buttons });
        };
        const ButtonSet = { OK: 'set OK', OK_CANCEL: 'set OK_CANCEL', YES_NO: 'set YES_NO' };
        const Button = { OK: 'OK', CANCEL: 'CANCEL', CLOSE: 'CLOSE', YES: 'YES', NO: 'NO' };
        return {
          createMenu: () => menu,
          Button,
          ButtonSet,
          alert: (...a) => {
            open('alert', a);
            if (a.at(-1) !== ButtonSet.YES_NO) return Button.OK;
            const next = g.answers.shift() ?? null;
            const answer = typeof next === 'function' ? next() : next;
            return Button[answer] ?? Button.CLOSE;
          },
          prompt: (...a) => {
            open('prompt', a);
            const next = g.answers.shift() ?? null;
            const text = typeof next === 'function' ? next() : next; // a function: something happens meanwhile
            return { getSelectedButton: () => (text === null ? Button.CLOSE : Button.OK), getResponseText: () => text ?? '' };
          },
        };
      },
    },
    ScriptApp: {
      getProjectTriggers: () => (op('triggers'), g.triggers.map((t) => t.api)),
      deleteTrigger: (api) => {
        op('delete trigger');
        g.triggers = g.triggers.filter((t) => t.api !== api);
      },
      newTrigger: (name) => {
        const t = { name };
        const b = {
          timeBased: () => ((t.timed = true), b),
          atHour: (h) => ((t.hour = h), b),
          nearMinute: (m) => ((t.minute = m), b),
          everyDays: (n) => ((t.days = n), b),
          inTimezone: (z) => ((t.zone = z), b),
          create: () => {
            op('new trigger', name);
            if (!t.timed || !t.days) throw new Error('harness: a trigger without a frequency');
            t.api = { getHandlerFunction: () => name };
            g.triggers.push(t);
            return t.api;
          },
        };
        return b;
      },
    },
    LockService: {
      getScriptLock: () => {
        let mine = false;
        return {
          tryLock: () => {
            if (g.locked || g.refuseLock > 0) {
              if (g.refuseLock > 0) g.refuseLock--;
              op('lock refused');
              return false;
            }
            op('lock');
            return (mine = g.locked = true);
          },
          releaseLock: () => {
            if (!mine) return;
            mine = g.locked = false;
            op('unlock');
          },
        };
      },
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => {
          g.fail.cache?.(k);
          if (k.length > 250) throw new Error('harness: cache name too long');
          const hit = g.cache.get(k);
          return hit && hit.until > g.now ? hit.value : null;
        },
        put: (k, value, seconds = 600) => {
          g.fail.cache?.(k);
          if (typeof value !== 'string') throw new Error('harness: a cache value is text');
          if (k.length > 250) throw new Error('harness: cache name too long');
          if (Buffer.byteLength(value) > 100 * 1024) throw new Error('harness: cache value too large');
          if (!(seconds >= 1 && seconds <= 21600)) throw new Error('harness: cache time out of range');
          g.cache.set(k, { value, until: g.now + seconds * 1000 });
        },
        remove: (k) => void g.cache.delete(k),
      }),
    },
    MailApp: {
      getRemainingDailyQuota: () => (g.fail.quota?.(), g.quota),
      sendEmail: (...a) => {
        notInLock('mail');
        op('mail');
        const count = String(a[0]).split(',').length; // Google counts recipients, not emails
        if (count > g.quota) throw new Error('harness: no emails left today');
        g.quota -= count;
        g.mail.push(a);
      },
    },
    UrlFetchApp: {
      fetch: (url) => {
        notInLock('fetch');
        g.fetches.push(url);
        if (!g.site) throw new Error('harness: the site cannot be reached');
        const { code, text } = g.site;
        return { getResponseCode: () => code, getContentText: () => text };
      },
    },
    // The Drive service with the scope drive.file: it sees only what this script made.
    Drive: {
      Files: {
        list: ({ q, orderBy, pageSize, fields }) => {
          notInLock('Drive');
          op('drive list');
          if (orderBy !== 'createdTime' || !fields.startsWith('files(')) throw new Error('harness: Drive.list with other options');
          const tests = q.split(' and ').map((part) => {
            const [, name, value] = /^(name|mimeType) = '([^']*)'$/.exec(part) ?? [];
            if (name) return (f) => f[name] === value;
            const [, parent] = /^'([\w-]+)' in parents$/.exec(part) ?? [];
            if (parent) return (f) => f.parents.includes(parent);
            if (part === "'me' in owners") return (f) => f.owner === 'me';
            if (part === 'trashed = false') return (f) => !f.trashed;
            throw new Error(`harness: Drive cannot read the search ${part}`);
          });
          return { files: g.drive.filter((f) => tests.every((t) => t(f))).slice(0, pageSize).map((f) => ({ id: f.id })) };
        },
        create: (item, blob, options) => {
          notInLock('Drive');
          if (options?.ignoreDefaultVisibility !== true) throw new Error('harness: the default of a domain can show this file to others');
          op('drive create', item.name);
          for (const p of item.parents ?? []) if (!g.drive.some((f) => f.id === p)) throw new Error(`harness: File not found: ${p}`);
          if (blob && blob.type !== item.mimeType) throw new Error('harness: two types for one file');
          const f = { id: `fakeDriveId${String(++g.driveSaves).padStart(6, '0')}`, trashed: false, owner: 'me', ...item, parents: [...(item.parents ?? ['root'])], bytes: blob ? Buffer.from(blob.bytes.map((b) => b & 255)) : null };
          g.drive.push(f);
          return { id: f.id, name: f.name, mimeType: f.mimeType };
        },
        remove: (id) => {
          notInLock('Drive');
          op('drive remove', id);
          const n = g.drive.findIndex((x) => x.id === id);
          if (n === -1) throw new Error(`harness: File not found: ${id}`);
          g.drive.splice(n, 1);
        },
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text) => ({ text, type: null, setMimeType(t) { this.type = t; return this; } }),
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      // Text with a charset, or bytes.
      computeDigest: (_, v) => signed(createHash('sha256').update(Array.isArray(v) ? Buffer.from(v.map((b) => b & 255)) : Buffer.from(v, 'utf8')).digest()),
      base64Decode: (text) => {
        if (text.length % 4 !== 0 && !/[^=]$/.test(text)) throw new Error('harness: Could not decode string.');
        return vm.runInContext('(a) => Array.from(a)', ctx)(signed(Buffer.from(text, 'base64')));
      },
      newBlob: (bytes, type, name) => ({ bytes, type, name }),
      computeHmacSha256Signature: (text, key) => signed(createHmac('sha256', key).update(text, 'utf8').digest()),
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes.map((b) => b & 255)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      getUuid: () => randomUUID(),
      formatDate: (d, zone, pattern) => {
        const p = Object.fromEntries(
          new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
            .formatToParts(d).map((x) => [x.type, x.value]),
        );
        const map = { yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second };
        return pattern.replace(/yyyy|MM|dd|HH|mm|ss/g, (t) => map[t]);
      },
    },
    console: Object.fromEntries(['log', 'info', 'warn', 'error'].map((k) => [k, (...a) => void g.console.push(a.map(String).join(' '))])),
  };
  Object.assign(ctx, services);
  Object.defineProperty(ctx, 'HtmlService', { get: () => (g.html++, {}) });
  for (const f of files) vm.runInContext(sources?.[f] ?? gsSource(f), ctx, { filename: `apps-script/${f}` });

  Object.defineProperty(ctx, 'KNOWN_PROPS_', { configurable: true, enumerable: true, get: () => known ?? {}, set: () => {} });

  // Each of these is started by Google as a run of its own.
  const byOwner = ['makeLiveTabs', 'tryOldOrders', 'bringInOldOrders', 'logOffsiteOrder', 'quoteRequest', 'makePaymentLink', 'openOrders', 'closeOrders', 'migrateTestSheet', 'resetTestSheet', 'markPaid', 'undoMarkPaid', 'markShipped', 'setUpDailyJobs', 'checkBeforePublish', 'publishSite', 'isItLive', 'restoreSettings', 'backUpNow', 'eraseCustomer'];
  for (const f of ['doPost', 'doGet', 'onOpen', 'onEdit', 'dailyJob', 'nightlyJob', ...byOwner]) {
    if (!ctx[f]) continue;
    const work = ownRun(ctx[f]);
    ctx[f] = (...a) => {
      const before = g.canAsk;
      g.canAsk = byOwner.includes(f);
      try { return work(...a); } finally { g.canAsk = before; }
    };
  }

  const sheet = (name) => g.sheets.find((s) => s.name === name);
  return withDrive({
    g,
    ctx,
    /**
     * The owner types or pastes in the Sheet: `values` is a block of rows. Google then starts onEdit. Only one cell
     * that is typed or chosen gives value and oldValue; `more.paste`: one cell that is pasted gives neither.
     */
    edit(name, row, column, values, more = {}) {
      const s = sheet(name);
      const c = s.rows[0].indexOf(column);
      const old = s.rows[row - 1]?.[c];
      values.forEach((line, i) => line.forEach((v, j) => {
        while (s.rows.length < row + i) s.rows.push([]);
        s.rows[row - 1 + i][c + j] = v;
      }));
      more.meanwhile?.();
      const e = { range: sheetApi(s).getRange(row, c + 1, values.length, values[0].length) };
      if (!more.paste && values.length === 1 && values[0].length === 1) Object.assign(e, { value: values[0][0] === '' ? undefined : String(values[0][0]), oldValue: old === '' ? undefined : old });
      return ctx.onEdit(e);
    },
    /** Sends a request object, or a body as it is, through the real doPost. Returns the parsed reply. */
    post(request) {
      const contents = typeof request === 'string' ? request : JSON.stringify(request);
      const out = ctx.doPost({ postData: { contents } });
      if (out.type !== 'application/json') throw new Error('harness: the reply is not JSON');
      const reply = JSON.parse(out.text);
      checkReply(contents, reply);
      return reply;
    },
    /** The rows of a tab as objects, by the names in its first row. */
    rows(name) {
      const [head = [], ...rest] = sheet(name)?.rows ?? [];
      return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
    },
    /** Puts a row in a tab as if it had been there, values as they are in the cells. */
    seed(name, row) {
      const s = sheet(name) ?? addSheet(name);
      if (!s.rows.length) s.rows.push(Object.keys(row));
      s.rows.push(s.rows[0].map((h) => (isDate(row[h]) ? makeDate(row[h].toISOString()) : (row[h] ?? ''))));
    },
    setCell(name, n, column, value) {
      const s = sheet(name);
      s.rows[n + 1][s.rows[0].indexOf(column)] = value;
    },
    sheet,
    addSheet,
    date: makeDate,
    clearCache: () => g.cache.clear(),
  });
}

/** A test copy after "migrate": every tab is there and empty, and nothing is in the journal. */
export function readyScript(options) {
  const s = createScript(options);
  s.ctx.migrateTestSheet();
  s.g.ops.length = 0;
  return s;
}

/** What is wrong with a reply, as the contract sees it. */
export const problemsOf = (action, reply) => replyProblems(action, reply);

const MADE_AT_RUN_TIME = ['ref', 'requestId', 'reviewId', 'claimToken', 'serverTime', 'updatedAt'];
/** A reply without the values that are made at run time, to compare it with an example. */
export function comparable(reply) {
  return JSON.parse(JSON.stringify(reply, (k, v) => (MADE_AT_RUN_TIME.includes(k) ? '(run time)' : v)));
}

export const example = (file, id) => {
  const found = load(file).cases.find((c) => c.id === id);
  if (!found) throw new Error(`no example "${id}" in ${file}`);
  return found;
};

// toMatchObject takes any two dates of the script's own realm as equal, because they are no `Date` of this one and have no keys.
// So every date is compared here by its time, also deep inside. Not under plain node, where nothing is expected.
if (process.env.VITEST) {
  const { expect } = await import('vitest');
  expect.addEqualityTesters([(a, b) => (isDate(a) && isDate(b) ? Object.is(a.getTime(), b.getTime()) : undefined)]);
}

/**
 * A whole JPEG of 16 by 16 as base64, another one for each n up to 2,097,151. The photo in the examples of the contract is
 * only the start of one, and the script refuses that (R-37).
 */
export const tinyPhoto = (n = 1) => {
  const parts = [
    [0xff, 0xd8],
    [0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0], // JFIF
    [0xff, 0xc0, 0, 11, 8, 0, 16, 0, 16, 1, 1, 0x11, 0], // 16 by 16, one colour
    [0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0], // the picture starts
    [1 + ((n >> 14) & 127), (n >> 7) & 127, n & 127],
    [0xff, 0xd9],
  ];
  return Buffer.from(parts.flat()).toString('base64');
};
/** The photo of an example of the contract, made whole. Anything else stays as it is. */
export const wholePhoto = (text) => (text.startsWith('/9j/') ? tinyPhoto(Buffer.from(text, 'base64').at(-1)) : text);

/** Shows every call to a Google service to `p.hook`, before and after it. */
export function probe(s) {
  const p = { n: 0, calls: [], hook: null };
  const isService = (r) => r && typeof r === 'object' && !Array.isArray(r) && Object.values(r).some((x) => typeof x === 'function');
  const wrap = (target, label) =>
    new Proxy(target, {
      get(t, k) {
        if (typeof t[k] !== 'function') return isService(t[k]) ? wrap(t[k], `${label}.${String(k)}`) : t[k];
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
  for (const n of ['SpreadsheetApp', 'CacheService', 'LockService', 'PropertiesService', 'UrlFetchApp', 'MailApp', 'Drive']) s.ctx[n] = wrap(s.ctx[n], n);
  return p;
}
/** Runs `act` once, right before or after the n-th call with this name. */
export function during(s, name, when, act, nth = 1) {
  const p = probe(s);
  let seen = 0;
  const done = { yet: false };
  p.hook = (c) => {
    if (c.name !== name || c.when !== when || ++seen !== nth) return;
    p.hook = null;
    done.yet = true;
    act();
  };
  return done;
}
