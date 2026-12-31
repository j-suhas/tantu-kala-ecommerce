// Heights of the sticky column, and what can be reached, on laptops at every zoom.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, SHOTS } from './kit.mjs';
test.beforeEach(({ page }) => closeNetwork(page));
const SIZES = [['1366@100', 1366, 768], ['1366@125', 1093, 614], ['1366@150', 911, 512], ['1366@200', 683, 384], ['half', 683, 768], ['half2', 960, 1080], ['1366 real window', 1366, 641], ['1920@150', 1280, 580], ['tablet', 820, 1180], ['tablet side', 1180, 820], ['1280x600', 1280, 600], ['tablet keyboard', 1180, 500], ['2560', 2560, 1440]];
test('the column with errors, wrap, offer', async ({ page }) => {
  await server(page, {});
  await openBag(page, [{ slug: 'full-500', qty: 2 }, { slug: 'full-200', qty: 1 }, { slug: 'two-left', qty: 5 }]);
  await settled(page);
  await id(page, 'gift-wrap').check(); await settled(page);
  const see = async (what) => {
    for (const [name, width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      const out = [];
      for (const f of ['line-qty', 'field-giftMessage', 'field-phone', 'field-note']) {
        await id(page, f).first().evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.waitForTimeout(60);
        out.push(await id(page, 'place-order').evaluate((b) => { const r = b.getBoundingClientRect(); const s = document.querySelector('.co-side').getBoundingClientRect(); return `${Math.round(r.top)}-${Math.round(r.bottom)}/${innerHeight}${r.bottom > innerHeight || r.top < 0 ? ' OUT' : ''} h${Math.round(s.height)}`; }));
      }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      console.log(what, name, `${width}x${height}`, out.join(' | '), wide > 0 ? `SIDEWAYS ${wide}` : '');
    }
  };
  await see('blocked');
  await id(page, 'line-qty').nth(2).fill('1'); await id(page, 'line-qty').nth(2).press('Enter'); await settled(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await see('plain');
  await page.setViewportSize({ width: 1366, height: 768 }); await settled(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(500);
  await see('errors');
  await page.setViewportSize({ width: 1366, height: 641 });
  await id(page, 'field-phone').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.screenshot({ path: `${SHOTS}/side-errors-1366x641.png` });
});
