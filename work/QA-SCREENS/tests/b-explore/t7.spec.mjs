import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, SHOTS, claimed, order, record, reopen } from './kit.mjs';
const SIZES = [[280, 653], [320, 640], [360, 800], [390, 844], [412, 915], [673, 841], [683, 384], [683, 768], [844, 390], [820, 1180], [911, 512], [960, 1080], [980, 1743], [1093, 614], [1180, 820], [1366, 768], [1920, 1080], [2560, 1440]];
const measure = (page) => page.evaluate(() => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push(`SIDEWAYS ${document.documentElement.scrollWidth - innerWidth}`);
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.co-trap,.co-unseen'); };
  const hit = [...document.querySelectorAll('#checkout a, #checkout button, #checkout input, #checkout summary, #checkout textarea')].filter(seen);
  for (const e of hit) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) out.push(`SMALL ${Math.round(r.width)}x${Math.round(r.height)} ${e.dataset.testid || e.textContent.slice(0, 20)}`); if (r.right > innerWidth + 1 || r.left < -1) out.push(`OUT ${e.dataset.testid || e.textContent.slice(0, 20)}`); }
  for (let i = 0; i < hit.length; i++) for (let j = i + 1; j < hit.length; j++) { if (hit[i].contains(hit[j]) || hit[j].contains(hit[i])) continue; const a = hit[i].getBoundingClientRect(), b = hit[j].getBoundingClientRect(); const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 2 && h > 2) out.push(`OVERLAP ${hit[i].dataset.testid || hit[i].textContent.slice(0, 15)} / ${hit[j].dataset.testid || hit[j].textContent.slice(0, 15)}`); }
  const cut = [...document.querySelectorAll('#checkout *')].filter((e) => seen(e) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible' && !/INPUT|TEXTAREA/.test(e.tagName)); for (const e of cut) out.push(`CUT ${e.textContent.slice(0, 20)}`);
  return [...new Set(out)];
});
for (const big of [1, 1.3, 2]) test(`every size, text x${big}`, async ({ page }, info) => {
  test.setTimeout(150_000);
  await closeNetwork(page); await server(page, { claim: ['offline'] });
  await openBag(page, [{ slug: 'full-1000', qty: 2 }, { slug: 'own', qty: 1, personalisation: { initials: 'AB', colour: 'Red' } }, { slug: 'sold', qty: 1 }]);
  const size = () => page.evaluate((b) => (document.documentElement.style.fontSize = `${100 * b}%`), big);
  const all = async (what) => { for (const [width, height] of SIZES) { await page.setViewportSize({ width, height }); await page.waitForTimeout(80); const m = await measure(page); if (m.length) console.log(info.project.name, `x${big}`, what, `${width}x${height}`, m.slice(0, 6).join('; ')); if (big === 1) await page.screenshot({ path: `${SHOTS}/${info.project.name}-${what}-${width}x${height}.png` }); } };
  await size(); await all('cart');
  await page.setViewportSize({ width: 390, height: 844 });
  await id(page, 'line-remove').nth(2).click(); await settled(page); await fill(page); await settled(page);
  await id(page, 'place-order').click(); await id(page, 'order-screen').waitFor(); await size(); await all('pay');
  await page.setViewportSize({ width: 390, height: 844 }); await settled(page);
  await id(page, 'ive-paid').click(); await id(page, 'claim-retry').waitFor({ timeout: 15000 }); await all('unsaved');
});
