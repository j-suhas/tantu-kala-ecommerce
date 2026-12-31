import * as k from './kit.mjs';
for (const s of ['android-360', 'ipad-1180']) {
  const p = await k.ctx(s); await k.closeNetwork(p); await p.route(/_astro\/.*\.js$/, (r) => r.abort()); await p.goto('/cart/'); await p.evaluate(() => document.getAnimations().forEach((a) => (a.currentTime = 15100))); await p.waitForTimeout(300);
  await p.screenshot({ path: `${k.OUT}g-lost-${s}.png` }); await p.context().close();
  const q = await k.ctx(s); await k.closeNetwork(q); await k.openBag(q, [{ slug: 'two-left', qty: 5 }]); await q.waitForTimeout(900); await q.screenshot({ path: `${k.OUT}g-stock-${s}.png`, fullPage: s !== 'ipad-1180' }); await q.context().close();
}
await k.end();
