// The word she gets when the pay screen is gone before the press, on a phone, an iPad and a computer; and the pay screen after a load.
import * as k from './kit.mjs';
for (const s of ['android-360', 'ipad-820', 'desktop-1366']) {
  const p = await k.ctx(s); await k.closeNetwork(p); await k.server(p, {});
  await p.route(/Placed\..*\.js$/, (r) => r.fulfill({ status: 404, body: 'x' }));
  await k.openBag(p, [{ slug: 'full-500', qty: 1 }]); await k.fill(p); await p.waitForTimeout(1200);
  await k.id(p, 'place-order').click(); await p.locator('#co-problem').waitFor(); await p.waitForTimeout(800);
  console.log(s, await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.activeElement.id]));
  await p.screenshot({ path: `${k.OUT}j-again-${s}.png`, scale: 'css' }); await p.context().close();
}
await k.end();
