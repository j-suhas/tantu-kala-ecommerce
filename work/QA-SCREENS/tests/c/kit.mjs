// The whole shop in one process, for the seams between page, script and owner: the built pages (with their real security
// policy) on slot 26, the REAL apps-script/*.gs behind the page's messages, and the owner's menu in the same test.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as base, expect } from '@playwright/test';
import { createStaticServer } from '../../../../scripts/uat/static-server.mjs';
import { readyScript, SETUP, probe } from '../../../../tests/gs/harness.mjs';

export { expect, probe };
export const SLOT = Number(process.env.TK_UAT_SLOT ?? 26);
export const PORT = 4321 + SLOT * 10;
export const SITE = `http://localhost:${PORT}`;
export const FAKE = `http://localhost:${8787 + SLOT * 10}`;
export const OWNER = 'owner (fake)';
export const id = (page, name) => page.getByTestId(name);
export const rupees = (t) => Number(String(t).replace(/[^\d]/g, ''));
export const DAY = 86_400_000;
export const HOUR = 3_600_000;
/** A moment in India: india('2026-12-31T23:59:50') */
export const india = (t) => Date.parse(`${t}+05:30`);

/** The pages. `web.use(folder)` is a publish: from then on the other build is online. */
export async function serve(dir) {
  const web = { dir: '', csp: '' };
  let inner;
  web.use = (to) => {
    web.dir = to;
    inner = createStaticServer(to);
    web.csp = (/Content-Security-Policy: (.*)/.exec(readFileSync(join(to, '_headers'), 'utf8')) ?? [])[1]
      .replace('connect-src ', `connect-src ${FAKE} `).replace('; upgrade-insecure-requests', '');
  };
  web.use(dir);
  const server = createServer((req, res) => {
    res.setHeader('content-security-policy', web.csp);
    inner.emit('request', req, res);
  });
  await new Promise((ok, no) => server.once('error', no).listen(PORT, '127.0.0.1', ok));
  web.close = () => (server.closeAllConnections(), new Promise((ok) => server.close(ok)));
  web.feed = () => JSON.parse(readFileSync(join(web.dir, 'pricing.json'), 'utf8'));
  return web;
}

/** The order script with the tabs made, on the price list of the site that is online. */
export function script(web, { now = Date.now(), props = {} } = {}) {
  const s = readyScript({ now, props: { ...SETUP, SITE_URL: SITE, OWNER_EMAIL: OWNER, LAST_BACKUP: new Date(now).toISOString(), ...props } });
  s.g.timeZone = 'Asia/Kolkata';
  const site = () => ({ code: 200, text: readFileSync(join(web.dir, 'pricing.json'), 'utf8') });
  Object.defineProperty(s.g, 'site', { configurable: true, get: site, set: () => {} });
  s.real = true; // the clock of the script goes with this computer
  s.offset = 0;
  s.sent = [];
  s.broken = [];
  s.plan = () => undefined;
  return s;
}
/** Connects every tab of the context with it. `s.plan(message, n)`: 'offline' | 'lost' | a number of ms | an answer. */
export async function connect(context, s) {
  s.outside = [];
  await context.route(/^https?:\/\/(?!localhost)/, (route) => {
    const url = route.request().url();
    s.outside.push(url);
    if (/postalpincode/.test(url)) return route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] });
    return route.abort();
  });
  await context.route(`${FAKE}/exec`, async (route) => {
    const text = route.request().postData();
    const m = JSON.parse(text);
    s.sent.push(m);
    let what = s.plan(m, s.sent.filter((x) => x.action === m.action).length);
    if (typeof what === 'number') { await new Promise((ok) => setTimeout(ok, what)); what = undefined; }
    if (what === 'offline') return route.abort('internetdisconnected').catch(() => {});
    if (what && typeof what === 'object') return route.fulfill({ json: { serverTime: new Date().toISOString(), ...what } }).catch(() => {});
    if (s.real) s.g.now = (s.base ?? Date.now()) + s.offset;
    let out;
    try { out = s.ctx.doPost({ postData: { contents: text } }).text; } catch (e) { s.broken.push(String(e)); return route.abort().catch(() => {}); }
    if (what === 'lost') return route.abort('connectionreset').catch(() => {});
    await route.fulfill({ contentType: 'application/json', body: out }).catch(() => {});
  });
}

/** What the owner does: selects a row, chooses the menu item, answers the windows. Gives every window that opened. */
export function menu(s, item, tab, key, ...answers) {
  if (tab) {
    const rows = s.sheet(tab).rows;
    const n = rows.findIndex((r) => r[0] === key);
    if (n < 0) throw new Error(`no row ${key} in ${tab}`);
    s.g.active = { tab, row: n + 1 };
  } else s.g.active = null;
  if (s.real) s.g.now = (s.base ?? Date.now()) + s.offset;
  s.g.answers = answers;
  s.g.dialogs.length = 0;
  s.g.toasts.length = 0;
  s.ctx[item]();
  return [...s.g.dialogs.map((d) => `[${d.kind}] ${d.title}\n${d.text}`), ...s.g.toasts.map((t) => `[toast] ${t}`)];
}
export const mails = (s) => s.g.mail.map(([to, subject, body, more]) => ({ to, subject, body, html: more?.htmlBody ?? '' }));

export const test = base.extend({
  web: [async ({}, use) => { const w = await serve(process.env.TK_SITE ?? join(process.cwd(), 'uat/c26')); await use(w); await w.close(); }, { scope: 'worker' }],
  s: async ({ web, context }, use) => { const s = script(web); await connect(context, s); await use(s); },
});
