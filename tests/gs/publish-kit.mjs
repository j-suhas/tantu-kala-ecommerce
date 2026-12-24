// What the tests of publishing share (PB-2). The dialogs and the web are made here, not in harness.mjs,
// because another branch changes that file.
import { NOON, readyScript, SETUP } from './harness.mjs';

export const KEYS = ['shipping.standard', 'shipping.freeAbove', 'giftWrap.fee', 'giftMessage.maxLength', 'cart.bulkPitchQty', 'cart.quoteAboveQty', 'offers.auto', 'offers.codes'];
const isGroup = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Settings as the owner would have them in the tab, [key, value] each, or null when a tab cannot hold them. */
export function rowsOf(settings) {
  if (!isGroup(settings)) return null;
  const rows = [];
  for (const [group, values] of Object.entries(settings)) {
    if (KEYS.some((k) => k.startsWith(`${group}.`))) {
      if (!isGroup(values)) return null;
      for (const [name, v] of Object.entries(values)) rows.push([`${group}.${name}`, v !== null && typeof v === 'object' ? JSON.stringify(v) : v]);
    } else if (isGroup(values)) for (const [name, v] of Object.entries(values)) rows.push([`${group}.${name}`, v]);
    else rows.push([group, Array.isArray(values) ? JSON.stringify(values) : values]);
  }
  return rows.filter(([, v]) => v !== undefined);
}
export function putSettings(s, settings) {
  for (const [key, value] of rowsOf(settings)) s.seed('Settings', { key, value: value ?? '', notes: '' });
  return s;
}
export function approve(s, over = {}) {
  s.seed('Reviews', { id: 'RV-260101-AAAA', key: 'k', payloadHash: 'h', ref: 'TK-260101-AAAA', createdAt: new Date(NOON), products: 'sample-rakhi-red', productSlug: 'sample-rakhi-red', rating: 5, text: 'Sample review text.', displayName: '', consent: true, photosFolderUrl: '', photoCount: 0, approved: true, ...over });
  return s;
}
export { NOON, readyScript, SETUP };

/** Made up, and put together here so that no address stands in the repository. */
export const HOOK = ['https://api.cloudflare.com/client/v4/workers/builds', 'deploy_hooks', 'made-up-0001'].join('/');
export const GOOD_REPLY = { success: true, errors: [], messages: [], result: { build_uuid: 'made-up', branch: 'v2', worker: 'sample' } };
export const BASE = { shipping: { standard: 89, freeAbove: 599 }, giftWrap: { fee: 30 }, giftMessage: { maxLength: 500 }, cart: { bulkPitchQty: 10, quoteAboveQty: 25 }, offers: { auto: [{ minGoods: 500, percentOff: 20, label: '20% off from ₹500' }], codes: [] } };

/**
 * A test Sheet that is ready to publish. s.web.hook and s.web.site say what the web answers: a function that
 * may throw, or { code, body }. s.calls holds each request, s.dialogs each window, s.answers what she does in them.
 */
export function shop({ props = {}, settings = BASE, now } = {}) {
  const s = readyScript(now ? { now } : {}); // the tabs are made as on the test Sheet, then the properties are set
  Object.assign(s.g.props, { DEPLOY_HOOK_TEST: HOOK }, props);
  for (const [k, v] of Object.entries(props)) if (v === undefined) delete s.g.props[k];
  putSettings(s, settings);
  s.calls = [];
  s.dialogs = [];
  s.answers = [];
  s.web = { hook: { code: 200, body: GOOD_REPLY }, site: () => { throw new Error('the site is away'); } };
  s.ctx.UrlFetchApp = {
    fetch(url, options = {}) {
      if (s.g.locked) throw new Error('kit: fetch while holding the lock');
      const method = String(options.method ?? 'get').toLowerCase();
      s.calls.push({ method, url, options });
      const answer = method === 'post' ? s.web.hook : s.web.site;
      const { code, body } = typeof answer === 'function' ? answer(url) : answer;
      // Without muteHttpExceptions Google throws, and its text quotes the address.
      if (code >= 400 && !options.muteHttpExceptions) throw new Error(`Request failed for ${url} returned code ${code}`);
      return { getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)) };
    },
  };
  const Button = { OK: 'OK', CANCEL: 'CANCEL', CLOSE: 'CLOSE', YES: 'YES', NO: 'NO' };
  const ButtonSet = { OK: 'set OK', OK_CANCEL: 'set OK_CANCEL', YES_NO: 'set YES_NO' };
  const open = (title, text, buttons) => {
    if (s.g.locked) throw new Error('kit: a window while holding the lock');
    if (!Object.values(ButtonSet).includes(buttons)) throw new Error('kit: a window without buttons');
    s.dialogs.push({ title, text, buttons });
  };
  const next = () => { const a = s.answers.shift() ?? null; return typeof a === 'function' ? a() : a; };
  s.ctx.SpreadsheetApp.getUi = () => ({
    Button,
    ButtonSet,
    alert: (...a) => { open(...a); return a[2] === ButtonSet.YES_NO ? (Button[next()] ?? Button.CLOSE) : Button.OK; },
    prompt: (...a) => { open(...a); const text = next(); return { getSelectedButton: () => (text === null ? Button.CLOSE : Button.OK), getResponseText: () => text ?? '' }; },
  });
  return s;
}
/** Starts a menu item and answers its windows. Gives the text of the last one, '' when none opened. */
export function start(s, item, ...answers) {
  s.answers = answers;
  s.dialogs.length = 0;
  s.ctx[item]();
  return s.dialogs.at(-1)?.text ?? '';
}
export const posts = (s) => s.calls.filter((c) => c.method === 'post');
export const published = (s) => s.rows('Publish log');
/** Everything that could leak: tabs, windows, emails, short messages and the console. */
export const everything = (s) => JSON.stringify([s.g.sheets.map((t) => t.rows), s.dialogs, s.g.mail, s.g.toasts, s.g.console, s.g.ops]);
export const setValue = (s, key, value) => { s.sheet('Settings').rows.find((r) => r[0] === key)[1] = value; };
/** Lets the site answer as a build with this version and these settings would. */
export function site(s, { version, source = 'sheet', settings = BASE, buildId = 'b1', priceBuildId = buildId, prices } = {}) {
  s.web.site = (url) => {
    if (/\/build\.json(\?|$)/.test(url)) return { code: 200, body: { buildId, builtAt: '2026-01-01T06:32:00.000Z', gitSha: '', settingsVersion: version, source, productCount: 3 } };
    if (/\/pricing\.json(\?|$)/.test(url)) return prices ?? { code: 200, body: { products: [], settings, buildId: priceBuildId } };
    return { code: 404, body: 'no such page' };
  };
}
export const newest = (s) => published(s).at(-1);
