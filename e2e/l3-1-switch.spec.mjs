// breaker, L3-1 B, question 5: with 'whatsapp' or a word nobody knows, no path sends an order.
import { test, expect } from '@playwright/test';
import { TYPO_URL, WHATSAPP_URL } from '../playwright.config.mjs';
import { WHO, closeNetwork, openPieces } from './bag-shop.mjs';

const K = 'AAAAAAAAAAAAAAAAAAAAAA';
for (const [word, url] of [['whatsapp', WHATSAPP_URL], ['Site (unknown)', TYPO_URL]])
  test(`${word}: storage from the time of 'site', forced submits and Enter send nothing`, async ({ page, request }) => {
    await closeNetwork(page);
    const posts = [];
    page.on('request', (r) => r.method() !== 'GET' && posts.push([r.method(), r.url()]));
    const { pieces } = await openPieces(request);
    const slug = pieces[0].slug;
    const payload = { items: [{ slug, qty: 1 }], customer: { name: WHO.name, phone: WHO.phone, address: WHO.address, pincode: WHO.pincode }, clientTotals: { itemsSubtotal: 1, discount: 0, delivery: 0, wrapFee: 0, total: 1 } };
    const states = {
      nothing: null,
      draft: { draft: { ...WHO, offerCode: 'SAMPLE30', giftWrap: true } },
      waiting: { draft: { ...WHO }, sent: { key: K, payload, firstSent: Date.now() } },
    };
    for (const [what, session] of Object.entries(states)) {
      await page.goto(`${url}/cart/`);
      await page.evaluate(([s, slug]) => {
        localStorage.clear(); sessionStorage.clear();
        localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug, qty: 1 }]));
        if (s) sessionStorage.setItem('tk_checkout_v2', JSON.stringify(s));
      }, [session, slug]);
      await page.reload();
      await expect(page.locator('#co-title')).toBeVisible();
      for (let round = 0; round < 2; round++) {
        await expect(page.getByTestId('place-order')).toHaveCount(0);
        await expect(page.getByTestId('retry')).toHaveCount(0);
        await expect(page.locator('[data-testid^="field-"]')).toHaveCount(0);
        await page.evaluate(() => document.querySelectorAll('form').forEach((f) => { f.requestSubmit(); f.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true })); }));
        for (const input of await page.locator('#checkout input:visible').all()) { await input.focus(); await page.keyboard.press('Enter'); }
        const back = page.getByTestId('back-to-details');
        if (await back.isVisible()) await back.click();
      }
      const text = await page.locator('#checkout').innerText();
      console.log(word, what, '=>', text.replace(/\s+/g, ' ').slice(0, 90));
      await expect(page.getByTestId('whatsapp-bag')).toBeVisible();
    }
    await page.waitForTimeout(500);
    expect(posts).toEqual([]);
  });
