import * as k from './kit.mjs';
const one = [{ slug: 'full-500', qty: 1 }];
const only = process.argv[2]?.split(',');
const run = async (name, shape, f, more) => {
  if (only && !only.includes(name)) return;
  const p = await k.ctx(shape, more); p.setDefaultTimeout(8000); await k.closeNetwork(p);
  const say = (...x) => console.log(`[${name} | ${shape}]`, ...x.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))));
  try { await f(p, say); } catch (e) { say('ERROR', e.message.split('\n').slice(0, 3).join(' / ')); }
  await p.context().close();
};
const text = (p, n = 160) => p.locator('#checkout').innerText().then((t) => t.replace(/\s+/g, ' ').slice(0, n));
/** Real connection limits through the browser, and a real press. When does anything change on the page? */
await run('weak', 'android-360', async (p, say) => {
  await k.server(p, { claim: [{ ...k.claimed(), wait: 3000 }] }); await k.reopen(p, k.record());
  const c = await p.context().newCDPSession(p);
  await c.send('Network.emulateNetworkConditions', { offline: false, latency: 2000, downloadThroughput: 5000, uploadThroughput: 5000 });
  await c.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await k.id(p, 'ive-paid').scrollIntoViewIfNeeded(); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.log = []; const s = performance.now(); let last; (function f() { const v = document.querySelector('[data-view]')?.dataset.view; if (v !== last) window.log.push([Math.round(performance.now() - s), last = v]); requestAnimationFrame(f); })(); });
  await k.id(p, 'ive-paid').tap(); await p.waitForTimeout(8000); say(await p.evaluate(() => window.log));
});
await run('fingers', 'android-360', async (p, say) => {
  const sent = await k.server(p, {}); await k.openBag(p, one); await k.fill(p); await p.waitForTimeout(1200);
  const r = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const b = document.querySelector('[data-testid="place-order"]'); const wrap = document.querySelector('[data-testid="gift-wrap"]');
    const ev = (el, t, id) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, detail: t === 'click' ? 1 : 0 }));
    wrap.click(); await wait(100); // the total changes
    ev(b, 'pointerdown', 11); // too early, and stays down
    await wait(900);
    ev(document.querySelector('h1'), 'pointerdown', 12); // a second finger somewhere
    await wait(20); ev(b, 'pointerup', 11); ev(b, 'click', 11); await wait(100);
    return b.textContent;
  });
  await p.waitForTimeout(500); say('second finger elsewhere', r, sent.create.length);
});
await run('key-while-finger', 'android-360', async (p, say) => {
  const sent = await k.server(p, {}); await k.openBag(p, one); await k.fill(p); await p.waitForTimeout(1200);
  await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const b = document.querySelector('[data-testid="place-order"]'); document.querySelector('[data-testid="gift-wrap"]').click(); await wait(100);
    const ev = (el, t, id) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: true, detail: t === 'click' ? 1 : 0 }));
    ev(b, 'pointerdown', 11); await wait(50); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true })); await wait(20); ev(b, 'pointerup', 11); ev(b, 'click', 11);
  });
  await p.waitForTimeout(500); say('key while early finger', sent.create.length);
});
await run('pay-fingers', 'android-360', async (p, say) => {
  const sent = await k.server(p, { claim: [k.claimed()] }); await k.reopen(p, k.record()); 
  await p.waitForFunction(() => document.querySelector('[data-testid="ive-paid"]'));
  await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const b = document.querySelector('[data-testid="ive-paid"]');
    const ev = (el, t, id) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, detail: t === 'click' ? 1 : 0 }));
    ev(b, 'pointerdown', 11); await wait(900); ev(document.body, 'pointerdown', 12); await wait(10); ev(b, 'pointerup', 11); ev(b, 'click', 11);
  });
  await p.waitForTimeout(500); say('early finger on I have paid, second elsewhere: claims', sent.claim.length);
});
for (const [n, r] of [['price', k.NO({ code: 'PRICE_CHANGED', message: 'x', retryable: false })], ['sold', k.NO({ code: 'SOLD_OUT', message: 'x', retryable: false, slugs: ['full-500'] })], ['limit', k.NO({ code: 'RATE_LIMITED', message: 'Too many orders just now. Please wait.', retryable: true })], ['closed', k.NO({ code: 'ORDERS_CLOSED', message: 'x', retryable: false })], ['fault', k.NO({ code: 'SERVER_ERROR', message: 'x', retryable: true })], ['bad', k.NO({ code: 'VALIDATION', message: 'x', field: 'customer.phone', retryable: false })]])
  await run('refused-' + n, 'desktop-1366', async (p, say) => {
    await k.server(p, { create: [r] }); await k.openBag(p, one); await k.fill(p); await p.waitForTimeout(1200); await k.id(p, 'place-order').click(); await p.waitForTimeout(4500); say(await text(p, 420));
  });
await run('qr-phone-files', 'android-360', async (p, say) => { const f = []; p.on('request', (r) => f.push(r.url().split('/').pop())); await k.server(p, {}); await k.reopen(p, k.record()); await p.waitForTimeout(1200); say(f.filter((x) => /browser/.test(x))); });
await run('twotabs', 'desktop-1366', async (p, say) => {
  await k.server(p, {}); await k.openBag(p, one); await k.fill(p); const q = await p.context().newPage(); await k.closeNetwork(q); await k.server(q, {}); await k.useFixture(q); await q.goto('/cart/'); await k.fill(q); await q.waitForTimeout(1200);
  await k.id(p, 'place-order').click(); await p.waitForTimeout(1200); say('tab1', await text(p, 60)); say('tab2', await text(q, 300));
});
await run('big-text', 'android-360', async (p, say) => { await k.server(p, {}); await p.addInitScript(() => addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%'))); await k.order(p); say(await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth])); await p.screenshot({ path: `${k.OUT}c-bigtext.png`, fullPage: true }); });
await run('goneapp', 'desktop-1366', async (p, say) => { await k.server(p, {}); await k.reopen(p, k.record()); await p.waitForTimeout(900); await k.id(p, 'show-app').click(); await k.id(p, 'pay-app').click(); await p.waitForTimeout(2200); await p.screenshot({ path: `${k.OUT}c-noapp.png` }); say(await p.evaluate(() => document.activeElement.getAttribute('aria-label'))); });
await k.end();
