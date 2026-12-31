// Random walks through both forms with a bad line, against the real script: what the page says must be what the Sheet and Drive hold.
import { test, expect, id, menu } from './kit.mjs';
import { picture, pick, picked, notPhotos } from './photos.mjs';
const rnd = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const SEEDS = (process.env.SEEDS ?? '1 2 3 4 5 6').split(' ').map(Number);
for (const kind of ['custom', 'bulk']) for (const seed of SEEDS)
  test(`walk ${kind} ${seed}`, async ({ page, s }, info) => {
    const r = rnd(seed * 7919 + (kind === 'bulk' ? 5 : 0)); const any = (a) => a[Math.floor(r() * a.length)];
    const log = [];
    const plans = []; s.plan = () => { const w = r() < 0.6 ? any(['offline', 'lost', 'lost', 700, { ok: false, error: { code: 'SERVER', message: 'x', retryable: true } }]) : 50; plans.push(typeof w === 'object' ? 'fault' : w); return w; };
    if (kind === 'bulk') await page.addInitScript(() => { if (!localStorage.getItem('tk_cart_v2')) localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'vitthal-rakhumai-rakhi-set', name: 'x', price: 249, qty: 30 }])); });
    await page.goto(`/${kind}-order/`);
    const words = `Walk ${kind} ${seed}`;
    const fill = async () => { for (const [k, v] of Object.entries({ description: words, name: 'Asha Sample', phone: '9000000001' })) await id(page, `field-${k}`).fill(v); };
    await fill();
    const n = Math.floor(r() * 4);
    if (n) { await pick(page, ...(await Promise.all(Array.from({ length: n }, (_, i) => picture(`p${i}.jpg`, any(['#aa3311', '#11aa33', '#3311aa', '#aaaa11']), 500 + 40 * i, 400)))), ...(r() < 0.3 ? [notPhotos[0]] : [])); await picked(page, n); }
    if (n > 1 && r() < 0.4) { await page.getByRole('button', { name: /^Remove/ }).first().click(); log.push('removed one'); await page.waitForTimeout(600); }
    for (let step = 0; step < 14; step++) {
      const text = await page.locator('main').innerText();
      if (/Request sent/.test(text)) break;
      if (r() < 0.15) { const v = page.viewportSize(); await page.setViewportSize({ width: v.height, height: v.width }); log.push('turn'); }
      const what = any(['tap', 'tap', 'tap', 'tap', 'tap', 'double', 'double', 'reload', 'back']);
      if (what === 'reload') { log.push('reload'); await page.reload(); }
      else if (what === 'back') { log.push('back'); await page.goto('/about/'); await page.goBack(); }
      else {
        const b = page.locator('#request button:visible, #request a[href^="#"]:visible').filter({ hasText: /send|retry|try|request|quote/i });
        const c = await b.count(); if (!c) { await page.waitForTimeout(700); continue; }
        const one = b.nth(Math.floor(r() * c)); const label = (await one.innerText().catch(() => '')).trim();
        if (/new request/i.test(label)) continue;
        if (/^(Send|Ask|Request|Get)/i.test(label) && (await id(page, 'field-name').count()) && !(await id(page, 'field-name').inputValue())) await fill();
        log.push(`${what} ${label}`);
        if (what === 'double') await one.dblclick({ timeout: 1500 }).catch(() => {}); else await one.click({ timeout: 1500 }).catch(() => {});
      }
      await page.waitForTimeout(500 + Math.floor(r() * 2500));
      await expect(id(page, 'request-sending')).toHaveCount(0, { timeout: 45_000 });
    }
    const text = (await page.locator('main').innerText()).replace(/\n+/g, ' | ').slice(0, 500);
    const req = s.rows('Requests');
    const files = s.g.drive.filter((f) => f.bytes);
    console.log(`\n${info.project.name} ${kind} ${seed}: photos ${n}; ${log.join(' > ')}\n plans ${plans.join(' ')}\n requests ${req.map((q) => `${q.id}:${q.photoCount}`).join(', ')}; files ${files.map((f) => f.name).join(', ')}\n page: ${text}`);
    expect(s.broken).toEqual([]);
    const m = /(\d) photos? received/.exec(text);
    if (/Request sent/.test(text)) { expect(req.length).toBeGreaterThan(0); expect(text).toContain(req.at(-1).id); }
    if (m) expect(files.filter((f) => f.name.startsWith(req.at(-1).id)).length).toBeGreaterThanOrEqual(Number(m[1]));
    expect(new Set(files.map((f) => f.name)).size).toBe(files.length);
  });
