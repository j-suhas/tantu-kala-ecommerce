// F2: the box beside the form with every message there is.
import * as k from './kit.mjs';
const p = await k.ctx('desktop-1366'); await k.closeNetwork(p);
for (const [w, h] of [[1366, 641], [911, 512], [1366, 768]]) {
  await p.setViewportSize({ width: w, height: h });
  await k.openBag(p, [{ slug: 'full-500', qty: 1 }]);
  if (h !== 768) { await k.id(p, 'field-phone').fill('12'); await k.id(p, 'field-city').fill('<b>'); await p.waitForTimeout(1200); await k.id(p, 'place-order').click(); await p.waitForTimeout(500); }
  await k.id(p, 'field-name').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(300);
  await p.screenshot({ path: `${k.OUT}m-${w}x${h}.png` });
}
await k.end();
