// The pages that the examples of ADD-CONTENT.md make, and the running trial festival of the throwaway shop around its India midnights.
// TK_SHOP2: a second throwaway shop, after guide.mjs and build.mjs <shop> G.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { test, expect, id, HOUR, DAY } from './kit.mjs';

const G = join(process.env.TK_SHOP2 ?? '', 'uat/G');
const A = join(process.env.TK_SHOP ?? '', 'uat/A');
const main = async (page) => (await page.locator('main').innerText()).replace(/\n+/g, ' | ');

test('the pages of the examples', async ({ page, web, s }) => {
  web.use(G);
  for (const p of ['products/example-blue-flower-rakhi', 'products/example-rakhi-pair-set', 'products/example-initials-keyring', 'products/trial-sold-out-piece']) {
    await page.goto(`/${p}/`);
    await page.waitForTimeout(400);
    console.log(`\n${p}: ${(await main(page)).slice(0, 900)}`);
    console.log('broken pictures', await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src)));
  }
  await page.goto('/shop/');
  console.log('in the list', await page.locator('main a[href*="/products/example-"]').count());
  web.use(A);
});

for (const [zone, off] of [['Asia/Kolkata', 0], ['America/Los_Angeles', 0], ['Pacific/Auckland', 0], ['Asia/Kolkata', -DAY]])
  test.describe(`${zone} ${off / DAY}`, () => {
    test.use({ timezoneId: zone });
    test('the festival around its midnights', async ({ page, web }) => {
      web.use(A);
      const file = readFileSync(join(process.env.TK_SHOP, 'uat/A/cart/index.html'), 'utf8');
      const [cutoff, end] = ['cutoffISO', 'endISO'].map((k) => Date.parse(new RegExp(`${k}(?:&quot;|&#34;|"):(?:&quot;|&#34;|")([^&"]+)`).exec(file)[1]));
      console.log(zone, off / DAY, new Date(cutoff).toISOString(), new Date(end).toISOString());
      for (const [what, t] of [['two minutes before the last moment', cutoff - 120_000], ['two minutes after it', cutoff + 120_000], ['before the end', end - 120_000], ['after the end', end + 120_000]]) {
        await page.clock.setFixedTime(t + off);
        for (const p of ['/', '/occasions/diwali/', '/cart/']) {
          await page.goto(p);
          await page.waitForTimeout(250);
          const b = await page.locator('body').innerText();
          console.log(`   ${what} ${p}: ${(b.match(/[^\n]*(trial festival|last day|order by|closed|\d+ (?:day|hour|minute)s? left)[^\n]*/gi) ?? []).slice(0, 5).join(' / ')}`);
        }
      }
    });
  });
