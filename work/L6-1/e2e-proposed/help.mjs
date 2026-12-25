// Shared by the L6-1 specs: a pretend order script that answers with the examples of the contract, and only when the
// test lets it. Time in the page is the test's own (page.clock), so nothing here waits for a real minute.
import { expect } from '@playwright/test';
import { load } from '../../../tests/contracts/load.mjs';
import { requestProblems } from '../../../tests/contracts/guards.mjs';
import { readQr } from '../../L3-3/e2e-proposed/qr-read.mjs';
import { FAKE } from './playwright.config.mjs';

export { FAKE };
export const REF = 'TK-000000-FAKA';
export const TOKEN = 'FAKE-pay-token-0000001';
export const LINK = `/pay/#ref=${REF}&t=${TOKEN}`;
export const OTHER = { ref: 'TK-000000-FAKB', token: 'FAKE-pay-token-0000002' };
export const id = (page, name) => page.getByTestId(name);
const { cases } = load('order.payInfo');
export const example = (name) => cases.find((c) => c.id === name).reply;
export const PAY = example('unpaid order');
export const amount = (n) => ({ ...PAY, data: { amount: n } });
export const PAID = example('already paid');
export const CLOSED = example('closed');
export const INVALID = example('wrong token');
export const LIMIT = example('too many tries');
export const FAULT = example('try again');
export const STUCK = example('saved amount does not add up');
/** Every answer after which there is nothing to pay, with the screen it brings. */
export const NOT_TO_PAY = { paid: PAID, closed: CLOSED, invalid: INVALID, limit: LIMIT, fault: FAULT, stuck: STUCK, offline: 'offline' };

/** An answer that waits until the test calls `release()`. */
export function held(reply) {
  let release;
  const wait = new Promise((r) => (release = r));
  return { wait, reply, release };
}

/**
 * `replies`: one answer for each message, the last one repeats; `server.replies` can be changed on the way. An answer is
 * a reply, 'offline', 'silent' (never an answer), or `held(...)`. Nothing else leaves this computer.
 */
export async function pretend(context, ...replies) {
  const server = { replies, sent: [], problems: [], outside: [], heard: [], bodies: [] };
  context.on('request', (r) => {
    server.heard.push(`${r.url()} ${r.headers().referer ?? ''}`);
    if (r.postData()) server.bodies.push(r.postData());
  });
  await context.route(/^https?:\/\/(?!localhost)/, (route) => (server.outside.push(route.request().url()), route.abort()));
  await context.route(`${FAKE}/exec`, async (route) => {
    const m = JSON.parse(route.request().postData());
    if (m.action !== 'order.payInfo') return route.fulfill({ json: { ok: true, data: { ok: true }, serverTime: PAY.serverTime } });
    server.sent.push(m);
    server.problems.push(...requestProblems(m));
    let what = server.replies.length > 1 ? server.replies.shift() : server.replies[0];
    if (what === 'silent') return;
    if (what.wait) {
      await what.wait;
      what = what.reply;
    }
    if (what === 'offline') return route.abort('internetdisconnected').catch(() => {});
    await route.fulfill({ json: what }).catch(() => {}); // the page may be gone
  });
  // The links to a UPI app that really went out, and never a real one.
  await context.addInitScript(() => {
    window.opened = [];
    window.addEventListener('click', (e) => {
      const link = e.target.closest?.('a[href^="upi:"]');
      if (!link) return;
      if (!e.defaultPrevented) window.opened.push(link.href);
      e.preventDefault();
    });
  });
  return server;
}
export const opened = (page) => page.evaluate(() => window.opened);
export const view = (page, name) => expect(page.locator(`#paylink [data-view="${name}"]`)).toBeVisible();

/** Opens the link with the test's own clock. */
export async function open(page, url = LINK) {
  if (!page.hasClock) await page.clock.install();
  page.hasClock = true;
  await page.goto(url);
}
/** Lets time pass in the page. After a change of the screen a tap counts only 0.7 seconds later. */
export const pass = (page, ms) => page.clock.runFor(ms);
export async function tap(page, name) {
  await pass(page, 800);
  await id(page, name).click();
}
/** The automatic tries of the client wait a few seconds in between; this lets them pass without waiting for them. */
export async function giveUp(page, name = 'offline') {
  await expect(async () => {
    await pass(page, 4000);
    await expect(page.locator(`#paylink [data-view="${name}"]`)).toBeVisible({ timeout: 300 });
  }).toPass();
}

/** On a phone only one tab is seen at a time; in a test all of them are. */
export const show = (page, state) =>
  page.evaluate((s) => {
    const change = document.visibilityState !== s;
    Object.defineProperty(document, 'visibilityState', { value: s, configurable: true });
    Object.defineProperty(document, 'hidden', { value: s === 'hidden', configurable: true });
    if (s === 'hidden') window.dispatchEvent(new Event('blur'));
    if (change) document.dispatchEvent(new Event('visibilitychange'));
    if (s === 'visible') window.dispatchEvent(new Event('focus'));
  }, state);

const WAYS = ['pay', 'pay-app', 'show-qr', 'show-app', 'qr', 'copy-upi', 'copy-amount', 'copy-note', 'pay-total'];
/** No link, no code, no UPI ID, no amount and nothing to copy, anywhere on the page. */
export async function noWayToPay(page) {
  for (const name of WAYS) await expect(id(page, name), name).toHaveCount(0);
  expect(await page.locator('#paylink').innerHTML()).not.toMatch(/upi:|[\w.-]+@[a-z]+|₹/i);
}
/** While the order is checked again: it keeps its place, and can be neither seen nor pressed. */
export async function nothingInSight(page) {
  for (const name of WAYS) expect(await id(page, name).evaluateAll((all) => all.filter((el) => el.checkVisibility({ visibilityProperty: true })).length), name).toBe(0);
}
/** Not the name nor the token of the order anywhere on the page. */
export async function nothingOfTheOrder(page) {
  await noWayToPay(page);
  expect(await page.content()).not.toMatch(/TK-\d|FAKE-pay/);
}
/** Address, both storages, history, cookies and title. */
export const traces = (page) =>
  page.evaluate(() => JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }, history.state, document.cookie, document.title]));

/** Every amount on the pay screen, and the QR code read from a picture of it. */
export async function amountsOf(page) {
  const phone = (await id(page, 'show-qr').count()) > 0;
  if (!(await id(page, phone ? 'qr' : 'pay-app').isVisible())) await tap(page, phone ? 'show-qr' : 'show-app');
  await expect(id(page, 'qr')).toBeVisible();
  const link = await id(page, 'pay-app').getAttribute('href');
  const code = readQr(await id(page, 'qr').screenshot({ animations: 'disabled' }));
  const rupees = (text) => Number(/₹([\d,]+)/.exec(text)[1].replaceAll(',', ''));
  const of = (u) => new URL(u).searchParams;
  return {
    link, code, payee: of(link).get('pa'), note: of(link).get('tn'),
    all: [rupees(await id(page, 'pay-total').innerText()), rupees(await id(page, 'pay-app').innerText()), rupees(await id(page, 'pay-amount').innerText()), Number(of(link).get('am')), Number(of(code).get('am'))],
  };
}
export const textOf = async (link) => new URL(await link.getAttribute('href')).searchParams.get('text');
