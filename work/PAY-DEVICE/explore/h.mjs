// Where does the page stand after "Place order", and after "I've paid"? The heading has to be in view.
import * as k from './kit.mjs';
for (const s of ['iphone', 'ipad-820', 'ipad-1180', 'android-360', 'desktop-1366']) for (const wait of [0, 1500]) {
  const p = await k.ctx(s); await k.closeNetwork(p);
  await k.server(p, { create: [(b) => ({ ...k.saved()(b), wait })], claim: [{ ...k.claimed(), wait }] });
  await k.openBag(p, [{ slug: 'full-500', qty: 1 }, { slug: 'full-1000', qty: 1 }]); await k.fill(p); await p.waitForTimeout(1200);
  await k.id(p, 'field-note').click(); // the last field, as after typing everything
  await k.id(p, 'place-order').click(); await k.id(p, 'order-screen').waitFor(); await p.waitForTimeout(2500);
  const at = () => p.evaluate(() => { const r = document.querySelector('h1').getBoundingClientRect(); return `h1 ${Math.round(r.top)} scroll ${Math.round(scrollY)} of ${document.documentElement.scrollHeight - innerHeight} focus ${document.activeElement.id}`; });
  const pay = await at(); await k.id(p, 'ive-paid').click(); await p.waitForTimeout(wait + 2500);
  console.log(s, wait, '| pay:', pay, '| claimed:', await at()); await p.context().close();
}
await k.end();
