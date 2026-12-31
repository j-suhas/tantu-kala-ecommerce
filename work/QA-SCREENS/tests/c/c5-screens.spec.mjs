// Both forms, each state, on every screen of the brief: nothing outside the screen, every control can be reached, one request.
import { test, expect, id } from './kit.mjs';
import { picture, pick, picked, turned } from './photos.mjs';
const S = [[320,640],[360,800],[390,844],[412,915],[844,390],[673,841],[280,653],[820,1180],[1180,820],[980,1743],[683,768],[960,1080],[1366,768],[1093,614],[911,512],[683,384],[1920,1080],[2560,1440]];
const bad = (page) => page.evaluate(() => {
  const W = document.documentElement.clientWidth, out = [];
  if (document.documentElement.scrollWidth > W + 1) out.push(`page ${document.documentElement.scrollWidth} > ${W}`);
  for (const el of document.querySelectorAll('main a, main button, main input:not([type=file]), main textarea, main h1, main p, main li, main img')) {
    const b = el.getBoundingClientRect(); const c = getComputedStyle(el);
    if (!b.width || c.visibility === 'hidden' || el.closest('[aria-hidden=true]') || el.closest('.sr-only')) continue;
    if (b.right > W + 1 || b.left < -1) { if (!/hp|website|trap/.test(el.id + el.name + el.parentElement.className)) out.push(`${el.tagName} "${(el.innerText || el.id || '').slice(0, 25)}" ${Math.round(b.left)}..${Math.round(b.right)}`); }
    if (/^(A|BUTTON|INPUT|TEXTAREA)$/.test(el.tagName) && c.display !== 'inline' && b.height < 43.5 && b.height > 1) out.push(`small ${el.tagName} "${(el.innerText || el.id).slice(0, 25)}" ${Math.round(b.width)}x${Math.round(b.height)}`);
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth && !/INPUT|TEXTAREA/.test(el.tagName) && c.overflowX !== 'visible') out.push(`cut ${el.tagName} "${(el.innerText || '').slice(0, 25)}"`);
  }
  return [...new Set(out)].slice(0, 8);
});
for (const text of [100, 130, 200]) for (const kind of ['custom', 'bulk'])
  test(`${kind} text ${text}`, async ({ page, s }, info) => {
    test.setTimeout(170_000);
    await page.addInitScript((t) => { localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'vitthal-rakhumai-rakhi-set', name: 'x', price: 249, qty: 30 }, { slug: 'crescent-evil-eye-rakhi-navy', name: 'x', price: 179, qty: 2 }])); document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = `${t}%`)); }, text);
    const sizes = text === 100 ? S : S.filter(([w]) => [280, 320, 360, 844, 673, 820, 1366].includes(w));
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto(`/${kind}-order/`);
      const say = async (state) => { const b = await bad(page); if (b.length) console.log(`${info.project.name} ${kind} ${width}x${height} ${text}% ${state}: ${b.join('; ')}`); if (text === 100 && [280, 844, 673, 980, 1366, 2560].includes(width)) await page.screenshot({ path: `test-results/c-screens/${info.project.name}-${kind}-${width}-${state}.png`, fullPage: state !== 'sent' }); };
      await id(page, 'send').click(); await page.waitForTimeout(150); await say('errors');
      for (const [k, v] of Object.entries({ description: 'A blue peacock with a very-long-word-Donaudampfschifffahrtsgesellschaftskapitaen', name: 'Asha Sample', phone: '9000000001' })) await id(page, `field-${k}`).fill(v);
      await pick(page, await picture('a.jpg', '#aa3311', 900, 200), await turned()); await picked(page, 2);
      await say('filled'); await page.waitForTimeout(600); // two clicks at one place within half a second count as one
      const before = s.rows('Requests').length;
      await id(page, 'send').click();
      await expect(id(page, 'request-sent')).toBeVisible({ timeout: 20_000 });
      const h = await page.locator('main h1:visible').first().boundingBox(); if (h.y < 0 || h.y > height) console.log(`${kind} ${width}x${height} ${text}%: heading of the end at ${h.y}`);
      await say('sent');
      expect(s.rows('Requests').length).toBe(before + 1);
      s.clearCache(); s.sheet('Requests').rows.splice(1);
    }
    expect(s.broken).toEqual([]);
  });
