// Local fake of the Tantu Kala Apps Script web app (kit v4, test-only — never part of the build).
// It runs the REAL apps-script/*.gs files in a Node sandbox with small stand-ins for the Google
// services it uses (SpreadsheetApp, MailApp, UrlFetchApp, PropertiesService, ContentService,
// Utilities). So validation, the server-side price re-check, the Sheet columns and the email
// text are production code; only storage (a JSON file) and email delivery (an outbox) are fake.
//
// Endpoints (default port 8787):
//   POST /exec          the web app (same body the site sends)     GET /exec   doGet()
//   GET  /              dashboard: Orders sheet + outbox (auto-refresh)
//   GET  /api/state     JSON { headers, orders[], v2, outbox[], logs[], requests[] } for tests; v2: the rows of each tab
//   GET  /orders.csv    the Orders sheet as CSV
//   POST /__reset       clear everything               GET /__delay?ms=5000   slow every /exec reply
// A reset starts a new generation and sets the delay back to 0: an /exec request that arrived
// before it answers {"ok":false,"error":"reset"} and writes nothing (#78). The drop, and any failure
// of such a request, goes to stderr: the test sheet it belonged to is gone.
// Data lives in uat/local/ (git-ignored), or uat/local-N/ for TK_UAT_SLOT=N. Uses only Node built-ins.
import { createServer } from 'node:http';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

// The setup list of the v2 script, for this computer only (apps-script/README.md).
const SHEET_ID = 'local-fake-sheet';
const SETUP = {
  ENV: 'test',
  TEST_SHEET_ID: SHEET_ID,
  ORDERS_OPEN: 'true',
  REQUESTS_OPEN: 'true',
  PAY_TOKEN_SECRET: 'fake secret for the local test sheet',
  BUILD_TOKEN: 'FAKE-build-token-00001',
};
const isV2 = (rows) => rows?.[0]?.[0] === 'ref'; // the columns of the v2 Orders tab
const MAX_BODY = 1024 * 1024; // Apps Script accepts more; 1 MB is plenty for an order
const STALE = '{"ok":false,"error":"reset"}';
const dropped = (when) => {
  console.error(`[fake] dropped a request sent before the last reset (${when})`);
  return STALE;
};
// Parallel slots must not share a state.json, or one fake overwrites another's test orders.
const dataFolder = (root, slot) => join(root, 'uat', slot ? `local-${slot}` : 'local');

/** JSON turns the times in the cells into text. The script needs them back as times, or it finds no order after a restart. */
function withDates(state) {
  const isTime = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v);
  for (const rows of Object.values(state.sheets ?? {}))
    for (const row of rows) row.forEach((v, i) => { if (isTime(v)) row[i] = new Date(v); });
  return state;
}

export function createFake({ root = process.cwd(), siteUrl = 'http://localhost:4321', dataDir, slot = 0, notifyEmail = 'owner (local fake outbox)' } = {}) {
  const dir = dataDir ?? dataFolder(root, slot);
  const file = join(dir, 'state.json');
  const blank = () => ({ sheets: {}, outbox: [], logs: [], requests: [] });
  let state = existsSync(file) ? withDates(JSON.parse(readFileSync(file, 'utf8'))) : blank();
  let delayMs = 0;
  let generation = 0;
  const cache = new Map(); // CacheService: name -> { value, until }
  const save = () => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(state, null, 2));
  };
  const reset = () => {
    generation++;
    delayMs = 0;
    state = blank();
    cache.clear();
    save();
  };

  // ---- Google service stand-ins (only what the script uses) ----
  const fetchCache = new Map();
  // How Sheets treats a value written to a cell: a leading apostrophe marks plain text and is not
  // shown; a leading "=" is run as a formula (marked here so tests can see it).
  const toCell = (v) => {
    if (v == null) return '';
    if (typeof v !== 'string') return v;
    if (v.startsWith("'")) return v.slice(1);
    return v.startsWith('=') ? `#FORMULA! ${v}` : v;
  };
  const sheetApi = (name) => {
    const rows = (state.sheets[name] ??= []);
    const cell = (r, c) => ({
      getValue: () => rows[r - 1]?.[c - 1] ?? '',
      setValue: (v) => {
        while (rows.length < r) rows.push([]);
        rows[r - 1][c - 1] = toCell(v);
      },
    });
    return {
      getMaxRows: () => Math.max(1000, rows.length),
      getMaxColumns: () => 100,
      insertRowsAfter: () => {},
      insertColumnsAfter: () => {},
      setFrozenRows: () => {},
      hideSheet: () => {},
      setName: (to) => {
        delete state.sheets[name];
        state.sheets[to] = rows;
      },
      getLastRow: () => rows.length,
      getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
      appendRow: (values) => rows.push(values.map(toCell)),
      getRange: (r, c, nr = 1, nc = 1) => {
        // Every setter gives the range back, as at Google, so a script may write them in any order.
        const range = {
          getValue: cell(r, c).getValue,
          setValue: (v) => (cell(r, c).setValue(v), range),
          setValues: (values) => {
            values.forEach((row, i) => row.forEach((v, j) => cell(r + i, c + j).setValue(v)));
            return range;
          },
          getValues: () =>
            Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? '')),
        };
        // Looks only: nothing to show here.
        for (const f of ['setNumberFormat', 'setDataValidation', 'setFontWeight']) range[f] = () => range;
        return range;
      },
    };
  };
  const services = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => ({ ...SETUP, OWNER_EMAIL: notifyEmail, SITE_URL: siteUrl })[k] ?? null,
      }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (n) => (state.sheets[n] ? sheetApi(n) : null),
        insertSheet: (n) => ((state.sheets[n] = []), sheetApi(n)),
        getId: () => SHEET_ID,
        getUrl: () => 'http://localhost/ (the local test sheet)',
        getSpreadsheetTimeZone: () => 'Asia/Kolkata',
        toast: () => {},
      }),
      flush: () => {},
      newDataValidation: () => {
        const rule = { requireValueInList: () => rule, setAllowInvalid: () => rule, build: () => rule };
        return rule;
      },
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cache.get(k)?.until > Date.now() ? cache.get(k).value : null),
        put: (k, value, seconds = 600) => cache.set(k, { value, until: Date.now() + seconds * 1000 }),
        remove: (k) => cache.delete(k),
      }),
    },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }),
    },
    MailApp: {
      getRemainingDailyQuota: () => 100,
      sendEmail: (to, subject, body) => state.outbox.push({ at: new Date().toISOString(), to, subject, body }),
    },
    UrlFetchApp: {
      fetch: (url) => {
        const hit = fetchCache.get(url) ?? { code: 599, text: '' };
        return { getResponseCode: () => hit.code, getContentText: () => hit.text };
      },
    },
    // The Drive service with the scope drive.file. Names and sizes only: no picture is kept on this computer.
    Drive: {
      Files: {
        list: ({ q }) => {
          const value = (name) => q.match(new RegExp(`${name} = '([^']*)'`))?.[1];
          const parent = q.match(/'([^']+)' in parents/)?.[1];
          const found = (state.drive ?? []).filter((f) => !f.trashed && f.name === value('name') && f.mimeType === value('mimeType') && (!parent || f.parents?.includes(parent)));
          return { files: found.slice(0, 1).map((f) => ({ id: f.id })) };
        },
        create: (item, blob) => {
          const f = { ...item, id: `local-${randomUUID()}`, bytes: blob ? blob.bytes.length : 0 };
          (state.drive ??= []).push(f);
          return { id: f.id };
        },
        remove: (id) => void (state.drive = state.drive.filter((f) => f.id !== id)),
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text) => ({ text, setMimeType() { return this; } }),
    },
    Utilities: {
      formatDate,
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (_, v) => [...createHash('sha256').update(typeof v === 'string' ? Buffer.from(v, 'utf8') : Buffer.from(v)).digest()],
      base64Decode: (text) => [...Buffer.from(text, 'base64')],
      newBlob: (bytes, type, name) => ({ bytes, type, name }),
      computeHmacSha256Signature: (text, key) => [...createHmac('sha256', key).update(text, 'utf8').digest()],
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      getUuid: () => randomUUID(),
    },
    console: {
      log: (...a) => state.logs.push(['log', a.join(' ')]),
      warn: (...a) => state.logs.push(['warn', a.join(' ')]),
      error: (...a) => state.logs.push(['error', a.join(' ')]),
    },
  };
  const ctx = vm.createContext({ ...services, JSON, Math, Date, String, Number, Object, Array, RegExp, isNaN });
  const gsDir = join(root, 'apps-script');
  for (const f of readdirSync(gsDir).filter((n) => n.endsWith('.gs')))
    vm.runInContext(readFileSync(join(gsDir, f), 'utf8'), ctx, { filename: `apps-script/${f}` });

  // UrlFetchApp is synchronous in Apps Script; prefetch the price list it will ask for.
  async function prefetch() {
    fetchCache.clear();
    const urls = [];
    if (siteUrl) urls.push(siteUrl.replace(/\/$/, '') + '/pricing.json');
    await Promise.all(
      urls.map(async (u) => {
        try {
          const r = await fetch(u, { signal: AbortSignal.timeout(4000) });
          fetchCache.set(u, { code: r.status, text: await r.text() });
        } catch {
          /* unreachable → 599, same as a failed UrlFetchApp call */
        }
      }),
    );
  }

  let queue = Promise.resolve();
  async function exec(body, born) {
    if (born !== generation) return dropped('queued'); // first, so it never asks for the price list
    let parsed = null;
    try { parsed = JSON.parse(body); } catch { /* the script answers that itself */ }
    await prefetch();
    if (born !== generation) return dropped('fetching prices');
    // The first message of the new shop makes the tabs. An "Orders" of an earlier version becomes an archive.
    if (parsed && Object.hasOwn(Object(parsed), 'v') && !isV2(state.sheets.Orders)) ctx.migrateTestSheet();
    const out = ctx.doPost({ postData: { contents: body } });
    save();
    return out.text;
  }
  const run = (body, born) => (queue = queue.then(() => exec(body, born), () => exec(body, born)));

  // orders: the rows of the tab Orders. v2: the rows of each tab, by tab name; null until there are tabs.
  const orderRows = () => (isV2(state.sheets.Orders) ? state.sheets.Orders : []);
  const asObjects = ([headers = [], ...data] = []) =>
    data.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
  function snapshot() {
    const rows = orderRows();
    const [headers = []] = rows;
    const orders = asObjects(rows);
    const v2 = isV2(state.sheets.Orders)
      ? Object.fromEntries(Object.entries(state.sheets).map(([n, r]) => [n, asObjects(r)]))
      : null;
    return { headers, orders, v2, outbox: state.outbox, logs: state.logs.slice(-50), requests: state.requests.slice(-50) };
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const send = (code, type, text) => {
      res.writeHead(code, { 'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
      res.end(text);
    };
    const born = generation; // the sheet this request was sent to
    try {
      if (url.pathname === '/exec' && req.method === 'POST') {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > MAX_BODY) return send(413, 'application/json', '{"ok":false,"error":"too large"}');
        }
        if (born !== generation) return send(200, 'application/json', dropped('uploading'));
        state.requests.push({ at: new Date().toISOString(), bytes: body.length, body: body.slice(0, 2000) });
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
        return send(200, 'application/json', await run(body, born));
      }
      if (url.pathname === '/exec') return send(200, 'application/json', ctx.doGet().text);
      if (url.pathname === '/api/state') return send(200, 'application/json', JSON.stringify(snapshot(), null, 2));
      if (url.pathname === '/orders.csv') return send(200, 'text/csv; charset=utf-8', toCsv(orderRows()));
      if (url.pathname === '/__reset' && req.method === 'POST') {
        reset();
        if (String(req.headers.accept ?? '').includes('text/html')) {
          res.writeHead(303, { location: '/' });
          return res.end();
        }
        return send(200, 'application/json', '{"ok":true}');
      }
      if (url.pathname === '/__delay') {
        delayMs = Math.max(0, Math.min(60000, Number(url.searchParams.get('ms')) || 0));
        return send(200, 'application/json', JSON.stringify({ ok: true, delayMs }));
      }
      if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', dashboard(snapshot()));
      return send(404, 'text/plain', 'not found');
    } catch (e) {
      if (born === generation) state.logs.push(['error', String(e?.stack ?? e)]);
      else console.error(`[fake] a request sent before the last reset failed: ${String(e)}`);
      return send(500, 'application/json', JSON.stringify({ ok: false, error: String(e) }));
    }
  });

  return {
    server,
    snapshot,
    reset,
    listen: (port = 8787, host = '127.0.0.1') => new Promise((ok, fail) => server.once('error', fail).listen(port, host, () => ok(server))),
    close: () => new Promise((ok) => server.close(ok)),
  };
}

export function resetData(root = process.cwd(), slot = 0) {
  rmSync(dataFolder(root, slot), { recursive: true, force: true });
}

/** Utilities.formatDate for the patterns the script uses ("dd MMM yyyy, hh:mm a", "yyyy-MM-dd HHmm"). */
function formatDate(d, timeZone, pattern) {
  if (pattern === 'yyyy-MM-dd HHmm')
    return new Date(d).toLocaleString('sv-SE', { timeZone }).slice(0, 16).replace(':', '');
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  const map = { dd: parts.day, MMM: parts.month, yyyy: parts.year, hh: parts.hour.padStart(2, '0'), mm: parts.minute, a: String(parts.dayPeriod).toUpperCase() };
  return pattern.replace(/dd|MMM|yyyy|hh|mm|a/g, (t) => map[t]);
}

function toCsv(rows) {
  const q = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(q).join(',')).join('\n') + '\n';
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function dashboard({ headers, orders, outbox }) {
  const th = headers.map((h) => `<th>${esc(h)}</th>`).join('');
  const rows = orders
    .slice()
    .reverse()
    .map((o) => `<tr>${headers.map((h) => `<td>${esc(o[h])}</td>`).join('')}</tr>`)
    .join('');
  const mails = outbox
    .slice()
    .reverse()
    .map((m) => `<details><summary>${esc(m.at)} — ${esc(m.subject)}</summary><pre>${esc(m.body)}</pre></details>`)
    .join('');
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="refresh" content="4"><title>Tantu Kala — local test sheet</title>
<style>body{font:14px system-ui;margin:16px;color:#222}table{border-collapse:collapse;font-size:12px}
td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:top;white-space:pre-wrap}th{background:#f4efe6}
.note{color:#666}button{font:inherit;padding:6px 12px}</style>
<h1>Local test sheet (fake Apps Script)</h1>
<p class="note">Runs the real <code>apps-script/*.gs</code>. Nothing here reaches Google or a customer. Refreshes every 4 s.
<form method="post" action="/__reset" style="display:inline"><button>Clear all test orders</button></form> · <a href="/orders.csv">CSV</a> · <a href="/api/state">JSON</a></p>
<h2>Orders (${orders.length})</h2><div style="overflow:auto"><table><tr>${th}</tr>${rows}</table></div>
<h2>Owner emails (${outbox.length})</h2>${mails || '<p class="note">No emails yet.</p>'}`;
}
