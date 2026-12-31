import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, translate, claimed, NO, saved } from './kit.mjs';
test('translated page, 60 random steps: does it break, does it still order', async ({ page }) => {
  test.setTimeout(150_000); page.setDefaultTimeout(1500);
  const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await closeNetwork(page); const sent = await server(page, { create: ['offline', 'offline', saved()], claim: [claimed()] });
  await openBag(page, [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 2 }, { slug: 'sale-200', qty: 1 }]);
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const acts = [
    () => page.getByRole('button', { name: 'One more' }).first().click(), () => page.getByRole('button', { name: 'One less' }).last().click(), () => id(page, 'gift-wrap').click(),
    async () => { await id(page, 'code').fill(['SAMPLE30', 'SAMPLESHIP', 'NOPE1', '', 'SAMPLEOLD'][rnd(5)]); await id(page, 'code-apply').click(); }, () => id(page, 'field-phone').fill(['12', '9000000001', ''][rnd(3)]).then(() => page.keyboard.press('Tab')),
    async () => { await id(page, 'field-name').fill(''); await page.waitForTimeout(750); await id(page, 'place-order').click(); }, () => id(page, 'line-qty').first().fill(String(rnd(30))).then(() => page.keyboard.press('Tab')),
  ];
  for (let i = 0; i < 45; i++) {
    if (!(await id(page, 'checkout').count())) { await page.evaluate(() => { localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":1},{"slug":"full-200","qty":2}]'); }); await page.reload(); }
    await translate(page); await acts[rnd(acts.length)]().catch((e) => errs.push('ACT ' + String(e).slice(0, 80)));
  }
  console.log('errors', errs);
  await page.evaluate(() => { sessionStorage.clear(); localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":1}]'); }); await page.reload(); await translate(page); await fill(page); await settled(page); await translate(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(3500); await translate(page); await settled(page);
  await id(page, 'retry').click({ timeout: 9000 }); await id(page, 'ive-paid').waitFor({ timeout: 9000 }); await translate(page); await settled(page); await id(page, 'ive-paid').click(); await page.waitForTimeout(800);
  console.log('end', (await page.locator('#checkout').innerText()).slice(0, 60), sent.create.length, errs.length);
});
