// WebKit, "Try again" after a load, with the file of the pay screen gone: is it asked for again, or does the browser still have it?
import * as k from './kit.mjs';
for (const s of ['iphone', 'android-360']) {
  const p = await k.ctx(s); await k.closeNetwork(p); const asked = [];
  p.on('response', (r) => /Placed\./.test(r.url()) && asked.push(`${r.status()} cache ${r.fromServiceWorker()}`));
  p.on('requestfailed', (r) => /Placed\./.test(r.url()) && asked.push('failed'));
  await k.server(p, { create: ['offline'] });
  await k.openBag(p, [{ slug: 'full-500', qty: 1 }]); await k.fill(p); await p.waitForTimeout(1200);
  await k.id(p, 'place-order').click(); await k.id(p, 'retry').waitFor({ timeout: 25000 });
  console.log(s, 'before', asked.splice(0));
  await p.route(/Placed\..*\.js$/, (r) => { asked.push('404 by test'); return r.fulfill({ status: 404, body: 'x' }); });
  await p.reload(); await k.id(p, 'retry').waitFor(); await p.waitForTimeout(1000);
  await k.id(p, 'retry').click(); await p.waitForTimeout(12000);
  console.log(s, 'after', asked, (await p.locator('#checkout').innerText()).replace(/\n+/g, ' | ').slice(0, 200)); await p.context().close();
}
await k.end();
