// Shared by the L3-3 specs, on top of the samples of L3-1.
import { expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { FAKE } from '../../L3-1/e2e-proposed/playwright.config.mjs';
import { WHO, fill, openBag, rupees, saved, useFixture } from '../../L3-1/e2e-proposed/bag-shop.mjs';
import { readQr } from './qr-read.mjs';

export const HOUR = 3_600_000;
export const REF = 'TK-000000-FAKA';
export const TOTAL = 489; // one piece of 500 less 20% is 400, and 89
export const id = (page, name) => page.getByTestId(name);
export const UPI_HASH = '2c025c2ececf011b';
export const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

/**
 * Answers in place of the order script, one list for each action; the last one repeats. Gives what was sent, in order.
 * 'offline': no answer. `wait`: milliseconds before the answer.
 */
export async function server(page, { create = [saved()], claim = [] }) {
  const sent = { create: [], claim: [], other: [] };
  await page.route(`${FAKE}/exec`, async (route) => {
    const body = JSON.parse(route.request().postData());
    const kind = { 'order.create': 'create', 'order.claimPaid': 'claim' }[body.action] ?? 'other';
    sent[kind].push(body);
    const list = { create, claim }[kind] ?? [];
    let reply = list[Math.min(sent[kind].length, list.length) - 1];
    if (typeof reply === 'function') reply = reply(body);
    if (!reply || reply === 'offline') return route.abort();
    const { wait, ...json } = reply;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    await route.fulfill({ json: { serverTime: new Date().toISOString(), ...json } }).catch(() => {}); // the page may be gone
  });
  return sent;
}
export const claimed = (status = 'Payment claimed', more = {}) => ({ ok: true, data: { status }, ...more });

/** From the bag to the pay screen, in this page. */
export async function order(page, lines = [{ slug: 'full-500', qty: 1 }]) {
  await openBag(page, lines);
  await fill(page, WHO);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750); // a press right after a change does not count
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  await settled(page);
}
/** Playwright's tabs are all visible at once; on a phone only one is. The others get `hidden`, with the signals of a browser. */
export async function front(tab, ...behind) {
  const show = (state) => {
    const change = document.visibilityState !== state;
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    Object.defineProperty(document, 'hidden', { value: state === 'hidden', configurable: true });
    if (state === 'hidden') window.dispatchEvent(new Event('blur'));
    if (change) document.dispatchEvent(new Event('visibilitychange'));
    if (state === 'visible') window.dispatchEvent(new Event('focus'));
  };
  for (const other of behind) await other.evaluate(show, 'hidden');
  await tab.bringToFront();
  await tab.evaluate(show, 'visible');
}
/** A click as a finger makes it, without the waiting of Playwright. */
export const tapNow = (page, name) => id(page, name).evaluate((b) => b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })));
/** The same at the very moment that `text` comes (or goes): waiting outside the page would take too long on a busy computer. */
export const tapWhen = (page, name, text, there = true) =>
  page.evaluate(async ([name, text, there]) => {
    while (document.querySelector('#checkout').textContent.includes(text) !== there) await new Promise((r) => setTimeout(r, 5));
    document.querySelector(`[data-testid="${name}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  }, [name, text, there]);
/** A tap on a screen that has just changed does not count. */
export const settled = (page) => page.waitForTimeout(800);

/** The record of an order, as this phone keeps it. `hours`: how long ago it was sent. */
export const record = ({ hours = 0, ...more } = {}) => ({
  ref: REF, total: TOTAL, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: new Date().toISOString(), firstSent: Date.now() - hours * HOUR, ...more,
});
/** Opens /cart/ on a phone that kept this record, with an empty bag. */
export async function reopen(page, rec, bag = []) {
  await useFixture(page);
  await page.addInitScript(([r, b]) => {
    if (sessionStorage.getItem('test-record')) return;
    sessionStorage.setItem('test-record', '1');
    localStorage.setItem('tk_last_order_v2', typeof r === 'string' ? r : JSON.stringify(r));
    localStorage.setItem('tk_cart_v2', JSON.stringify(b));
  }, [rec, bag]);
  await page.goto('/cart/');
}

/** Nothing on the page may let her pay: no link, no code, no UPI ID, nothing to copy for a payment, no "I've paid". */
export async function noWayToPay(page, { amount = true } = {}) {
  for (const name of ['pay', 'pay-app', 'show-qr', 'show-app', 'qr', 'copy-upi', 'copy-amount', 'copy-note', 'ive-paid']) await expect(id(page, name), name).toHaveCount(0);
  const html = await page.locator('#checkout').innerHTML();
  expect(html).not.toMatch(/upi:|[\w.-]+@[a-z]+/i);
  if (!amount) expect(html).not.toMatch(/₹/);
}
export const saysThanks = (page) => page.locator('#checkout').innerText().then((t) => /thank/i.test(t));

/** Every amount on the pay screen, and the QR code read from a picture of it. */
export async function amountsOf(page) {
  if (await id(page, 'show-qr').count()) {
    if (!(await id(page, 'qr').isVisible())) await id(page, 'show-qr').click();
  } else if (!(await id(page, 'pay-app').isVisible())) await id(page, 'show-app').click();
  await expect(id(page, 'qr')).toBeVisible();
  await expect(id(page, 'pay-app')).toBeVisible();
  const link = await id(page, 'pay-app').getAttribute('href');
  const code = readQr(await id(page, 'qr').screenshot({ animations: 'disabled' }));
  return {
    link, code,
    total: rupees(await id(page, 'order-total').innerText()),
    big: rupees(await id(page, 'pay-total').innerText()),
    button: rupees(await id(page, 'pay-app').innerText()),
    row: rupees(await id(page, 'pay-amount').innerText()),
    inLink: Number(new URL(link).searchParams.get('am')),
    inCode: Number(new URL(code).searchParams.get('am')),
  };
}
