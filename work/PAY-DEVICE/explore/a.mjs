import * as k from './kit.mjs';
for (const s of Object.keys(k.SHAPES)) {
  const p = await k.ctx(s);
  await k.closeNetwork(p); await k.server(p, { create: [k.saved()], claim: [k.claimed()] });
  await k.openBag(p, [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 2 }]);
  await k.fill(p);
  await p.waitForTimeout(900);
  console.log(s, 'cart', JSON.stringify(await k.tops(p, ['bag-lines', 'field-name', 'field-note', 'sum-total', 'place-order'])), 'doc', await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight]));
  await p.screenshot({ path: `${k.OUT}a-${s}-cart.png`, fullPage: true });
  await k.id(p, 'place-order').click();
  await k.id(p, 'order-screen').waitFor({ timeout: 20000 }).catch(() => console.log('NO ORDER SCREEN'));
  await p.waitForTimeout(900);
  console.log(s, 'pay', JSON.stringify(await k.tops(p, ['already-paid', 'pay-app', 'show-qr', 'qr', 'pay-rows', 'show-app', 'ive-paid'])), 'match', await p.evaluate(() => [matchMedia('(hover: none) and (pointer: coarse)').matches, navigator.maxTouchPoints, document.documentElement.scrollWidth, innerWidth]));
  await p.screenshot({ path: `${k.OUT}a-${s}-pay.png`, fullPage: true });
  await p.context().close();
}
await k.end();
