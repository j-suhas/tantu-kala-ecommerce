import * as k from './kit.mjs';
const only = process.argv[2]?.split(',');
const run = async (name, shape, f, more) => {
  if (only && !only.includes(name.split(' ')[0])) return;
  const p = await k.ctx(shape, more);
  p.setDefaultTimeout(8000);
  await k.closeNetwork(p);
  const say = (...x) => console.log(`[${name} | ${shape}]`, ...x.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))));
  try { await f(p, say); } catch (e) { say('ERROR', e.message.split('\n').slice(0, 3).join(' / ')); }
  await p.context().close();
};
const one = [{ slug: 'full-500', qty: 1 }];
const text = (p) => p.locator('#checkout').innerText().then((t) => t.replace(/\s+/g, ' ').slice(0, 400));

for (const s of ['android-360', 'iphone', 'desktop-1366']) await run('claim slow', s, async (p, say) => {
  await k.server(p, { claim: [{ ...k.claimed(), wait: 6000 }] });
  await k.reopen(p, k.record());
  await k.id(p, 'ive-paid').scrollIntoViewIfNeeded(); await p.waitForTimeout(900);
  const log = await p.evaluate(async () => {
    const out = []; const t0 = performance.now(); let last;
    const b = document.querySelector('[data-testid="ive-paid"]');
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    while (performance.now() - t0 < 7500) {
      const w = document.querySelector('[data-testid="claiming"]'); const r = w?.getBoundingClientRect();
      const now = JSON.stringify([document.querySelector('[data-view]')?.dataset.view, r && [Math.round(r.top), Math.round(r.bottom), innerHeight], document.activeElement?.id || document.activeElement?.tagName]);
      if (now !== last) { out.push([Math.round(performance.now() - t0), now]); last = now; }
      await new Promise((r) => setTimeout(r, 20));
    }
    return out;
  });
  say(log);
});
await run('claim real-throttle', 'android-360', async (p, say) => {
  await k.server(p, { claim: [{ ...k.claimed(), wait: 7000 }] });
  await k.reopen(p, k.record()); await p.waitForTimeout(900);
  await k.id(p, 'ive-paid').click(); await p.waitForTimeout(250);
  say(await text(p)); await p.screenshot({ path: `${k.OUT}b-claiming.png` });
});
await run('leave reload', 'android-360', async (p, say) => {
  await k.server(p, {}); await k.reopen(p, k.record(), one); await p.waitForTimeout(900);
  await k.id(p, 'leave-order').click(); await p.waitForTimeout(300); say('left', (await text(p)).slice(0, 60));
  for (let i = 0; i < 2; i++) { await p.reload(); await p.waitForTimeout(900); say('reload', (await text(p)).slice(0, 60)); }
});
for (const s of ['android-360', 'iphone']) await run('back-forward', s, async (p, say) => {
  await k.server(p, {}); await k.order(p);
  await p.goto('/shop/'); await p.goBack(); await p.waitForTimeout(1200); say('back', (await text(p)).slice(0, 150));
  await p.goForward(); await p.goBack(); await p.waitForTimeout(900); say('back2', (await text(p)).slice(0, 80));
});
for (const s of ['android-360', 'iphone']) await run('errors', s, async (p, say) => {
  await k.server(p, {}); await k.openBag(p, one); await p.waitForTimeout(900);
  await k.id(p, 'place-order').click(); await p.waitForTimeout(400); say(await p.locator('#co-problem').innerText());
  const v = await k.inView?.(p.locator('#co-problem')).catch(() => null); say(v);
  for (const l of await p.locator('#co-problem a').all()) { await l.click(); say(await l.innerText(), await p.evaluate(() => { const a = document.activeElement; const r = a.closest('.co-field').getBoundingClientRect(); return [a.id, Math.round(r.top), Math.round(r.bottom), innerHeight]; })); }
  await p.screenshot({ path: `${k.OUT}b-errors-${s}.png`, fullPage: true });
});
await run('lost', 'android-360', async (p, say) => {
  await k.server(p, { create: ['offline'] }); await k.openBag(p, one); await k.fill(p); await p.waitForTimeout(1200);
  const t = Date.now(); await k.id(p, 'place-order').click(); await p.waitForTimeout(200); say(await k.id(p, 'place-order').innerText());
  await k.id(p, 'place-failed').waitFor({ timeout: 40000 }); say(Date.now() - t, await text(p));
  await p.reload(); await p.waitForTimeout(900); say('reload', await text(p));
  await k.id(p, 'back-to-details').click(); await p.waitForTimeout(300); say('form kept', await k.id(p, 'field-name').inputValue());
  await p.reload(); await p.waitForTimeout(900); say('reload after back', (await text(p)).slice(0, 100));
});
await run('double', 'desktop-1366', async (p, say) => {
  const sent = await k.server(p, { create: [(b) => ({ ...k.saved()(b), wait: 1500 })] }); await k.openBag(p, one); await k.fill(p); await p.waitForTimeout(1200);
  await k.id(p, 'place-order').dblclick(); await p.waitForTimeout(3000); say(sent.create.length, (await text(p)).slice(0, 80));
  await k.id(p, 'ive-paid').dblclick(); await p.waitForTimeout(800); say('claims', sent.claim.length, (await text(p)).slice(0, 80));
});
await run('blocked storage', 'android-360', async (p, say) => {
  await p.addInitScript(() => { for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { get() { throw new DOMException('no', 'SecurityError'); } }); });
  await k.server(p, {}); await k.useFixture(p); await p.goto('/cart/'); await p.waitForTimeout(900); say(await text(p));
});
await run('rotate', 'iphone', async (p, say) => {
  await k.server(p, {}); await k.order(p); await k.id(p, 'show-qr').click(); await p.waitForTimeout(500);
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(400);
  say(await k.tops(p, ['pay-app', 'show-qr', 'qr', 'pay-rows', 'ive-paid'])); await p.screenshot({ path: `${k.OUT}b-rotate.png`, fullPage: true });
});
await run('zoom', 'desktop-1366', async (p, say) => {
  await k.server(p, {}); await p.setViewportSize({ width: 683, height: 384 }); await k.order(p);
  say(await k.tops(p, ['qr', 'pay-rows', 'ive-paid', 'show-app']), await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
});
await run('nextday', 'android-360', async (p, say) => { await k.server(p, {}); await k.reopen(p, k.record({ hours: 26 }), []); await p.waitForTimeout(900); say(await text(p)); });
for (const f of ['mount', 'preact.module', 'hoisted']) await run('cartlost ' + f, 'android-360', async (p, say) => {
  await p.route(`**/_astro/${f}.*.js`, (r) => r.abort()); await k.openBag(p, one); await p.waitForTimeout(12000); say(await text(p));
});
await run('slowqr', 'desktop-1366', async (p, say) => {
  await p.route('**/_astro/browser.*.js', async (r) => { await new Promise((x) => setTimeout(x, 5000)); r.continue(); }); await k.server(p, {}); await k.reopen(p, k.record()); await p.waitForTimeout(900); say(await k.id(p, 'qr-text').innerText());
});
await k.end();
