import { expect, id } from './kit.mjs';
export const WHO = { name: 'Asha Sample', phone: '9000000001', address: '12 Sample Lane, Sample Area', pincode: '411038' };
export const day = (now = Date.now()) => new Date(now + 19_800_000).toISOString().slice(0, 10);
/** The cart with these lines, filled in, ready for "Place order". */
export async function open(page, lines, { code, wrap, who = {} } = {}) {
  await page.addInitScript((l) => { if (!sessionStorage.getItem('b')) localStorage.setItem('tk_cart_v2', JSON.stringify(l)); sessionStorage.setItem('b', '1'); }, lines.map((l) => ({ name: 'x', price: 1, ...l })));
  await page.goto('/cart/');
  for (const [k, v] of Object.entries({ ...WHO, ...who })) await id(page, `field-${k}`).fill(v);
  if (code) { await page.getByLabel(/offer code/i).first().fill(code); await page.getByRole('button', { name: /^apply/i }).click(); }
  if (wrap) await page.locator('#checkout input[type=checkbox]').first().check();
  await expect(id(page, 'field-city')).toHaveValue('Pune'); await page.waitForTimeout(900);
}
