// Shared by the L5-1 specs: a pretend order script that answers with the examples of the contract.
import { load, OTHER_PHONE, PHONE } from '../../../tests/contracts/load.mjs';
import { requestProblems } from '../../../tests/contracts/guards.mjs';
import { FAKE } from './playwright.config.mjs';

export { FAKE, OTHER_PHONE, PHONE };
export const URL = '/order-status/';
export const REF = 'TK-000000-FAKA';
export const OLD_REF = 'TK-0000-FA4E';
export const NUMBER = 'SAMPLE000000IN';
export const COURIER = 'Sample Courier';
export const id = (page, name) => page.getByTestId(name);
const cases = load('order.status').cases;
export const example = (name) => cases.find((c) => c.id === name).reply;
export const is = (status, more = {}) => ({ ok: true, data: { status, updatedAt: '2026-01-01T06:30:00.000Z', ...more }, serverTime: '2026-01-01T06:30:00.000Z' });
export const fault = (retryable) => ({ ok: false, error: { ...example('try again').error, retryable } });
export const shipped = (more = {}) => is('Shipped', { courier: COURIER, trackingNumber: NUMBER, ...more });

/**
 * `plan(message, n)` answers the n-th message (from 1): a reply, 'offline', 'silent' (never an answer), or
 * { wait, reply }. Nothing else leaves this computer.
 */
export async function pretend(context, plan) {
  const server = { sent: [], problems: [], outside: [], heard: [] };
  context.on('request', (r) => server.heard.push(`${r.url()} ${r.headers().referer ?? ''}`));
  await context.route(/^https?:\/\/(?!localhost)/, (route) => (server.outside.push(route.request().url()), route.abort()));
  await context.route(`${FAKE}/exec`, async (route) => {
    const m = JSON.parse(route.request().postData());
    server.sent.push(m);
    server.problems.push(...requestProblems(m));
    let what = plan(m, server.sent.length);
    if (what === 'silent') return;
    if (what?.wait) {
      await new Promise((done) => setTimeout(done, what.wait));
      what = what.reply;
    }
    if (what === 'offline') return route.abort('internetdisconnected').catch(() => {});
    await route.fulfill({ json: what }).catch(() => {}); // the page may be gone
  });
  return server;
}
export async function open(page) {
  await page.goto(URL);
  await page.locator('[data-testid="check"]:not([disabled])').waitFor();
}
/** A tap of its own. The page takes two taps at one place within half a second as one, and a test is faster than that. */
export async function tap(locator) {
  await locator.page().waitForTimeout(550);
  await locator.click();
}
export async function look(page, ref = REF, phone = PHONE) {
  await id(page, 'field-ref').fill(ref);
  await id(page, 'field-phone').fill(phone);
  await tap(id(page, 'check'));
}
export const textOf = async (link) => new globalThis.URL(await link.getAttribute('href')).searchParams.get('text');
/** Address, both storages, history and cookies. */
export const traces = (page) =>
  page.evaluate(() => JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }, history.state, document.cookie, document.title]));

/** Is all of it on the screen, with nothing on top of it? */
export const uncovered = (locator) =>
  locator.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    const boxes = [...range.getClientRects()].filter((r) => r.width > 1);
    const free = boxes.every((r) => [r.left + 1, r.right - 2].every((x) => [r.top + 1, r.bottom - 2].every((y) => {
      const top = document.elementFromPoint(x, y);
      return top && (el.contains(top) || top.contains(el));
    })));
    return b.top >= 0 && b.bottom <= innerHeight && boxes.length > 0 && free;
  });
