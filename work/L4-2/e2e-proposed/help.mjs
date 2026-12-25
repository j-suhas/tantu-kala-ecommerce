// What the L4-2 specs add to the pretend server and pictures of L4-1.
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { PHONE, id } from '../../L4-1/e2e-proposed/help.mjs';

export * from '../../L4-1/e2e-proposed/help.mjs';
export const BULK = '/bulk-order/';
export const isUpload = (m) => m.action === 'request.uploadPhoto';

const products = JSON.parse(readFileSync(new URL('../../../src/data/products.json', import.meta.url), 'utf8'));
const live = products.filter((p) => p.status === 'available');
export const [A, B, C] = live;
export const OUT = products.find((p) => p.status === 'sold_out');
/** `n` lines that differ: the pieces of the shop, each with a made-up choice. */
export const many = (n) => Array.from({ length: n }, (_, i) => ({ slug: live[i % live.length].slug, qty: 1, personalisation: { colour: `Sample colour ${i}` } }));

/** Puts pieces into the bag before a page of the shop has loaded. */
export async function setBag(page, lines, key = 'tk_cart_v2') {
  await page.goto('/robots.txt');
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, lines]);
}
export const bagText = (page) => page.evaluate(() => localStorage.getItem('tk_cart_v2'));
export async function open(page, lines) {
  if (lines) await setBag(page, lines);
  await page.goto(BULK);
  await expect(id(page, 'request-form')).toBeVisible();
}
export async function who(page, more = {}) {
  for (const [field, value] of Object.entries({ name: 'Sample Customer', phone: PHONE, ...more })) await id(page, `field-${field}`).fill(value);
}
export const line = (page, at) => id(page, 'bulk-line').nth(at);
export const send = (page) => id(page, 'send').click();
/** Two clicks at one place within half a second count as one. */
export const pause = (page) => page.waitForTimeout(550);
/** How far the focused line stands under the header, or over the end of the screen. 0 is right. */
export const hidden = (page) => page.evaluate(() => {
  const at = document.activeElement;
  const text = (at.querySelector('strong') ?? at).getBoundingClientRect();
  const head = document.querySelector('header').getBoundingClientRect().bottom;
  return at === document.body ? 'no focus' : Math.round(Math.max(0, head - text.top, text.bottom - innerHeight));
});
