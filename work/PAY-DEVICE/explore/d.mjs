import * as k from './kit.mjs';
const REF = 'TK-000000-FAKA', TOKEN = 'FAKE-pay-token-0000001', LINK = `/pay/#ref=${REF}&t=${TOKEN}`;
const run = async (name, shape, f) => {
  const p = await k.ctx(shape); p.setDefaultTimeout(8000); await k.closeNetwork(p);
  await p.route(`${k.FAKE}/exec`, (r) => r.fulfill({ json: { ok: true, serverTime: new Date().toISOString(), data: { ref: REF, amount: 489 } } }));
  const say = (...x) => console.log(`[${name} | ${shape}]`, ...x.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))));
  try { await f(p, say); } catch (e) { say('ERROR', e.message.split('\n').slice(0, 3).join(' / ')); }
  await p.context().close();
};
const text = (p) => p.locator('main').innerText().then((t) => t.replace(/\s+/g, ' ').slice(0, 260));
for (const s of ['android-360', 'iphone', 'ipad-820', 'ipad-1180', 'android-desktopsite-980', 'desktop-1366']) await run('paylink', s, async (p, say) => {
  await p.goto(LINK); await p.waitForTimeout(1500); say(await k.tops(p, ['paid-already', 'pay-app', 'show-qr', 'qr', 'pay-rows', 'show-app', 'whatsapp'])); await p.screenshot({ path: `${k.OUT}d-${s}.png`, fullPage: true });
});
const src = async (p, path) => { const r = await p.request.get(path); return [...(await r.text()).matchAll(/src="(\/_astro\/[^"]+)"/g)].map((m) => m[1]); };
for (const path of [LINK, '/order-status/']) {
  await run('no-first-script ' + path.slice(0, 6), 'android-360', async (p, say) => {
    say('scripts', await src(p, path)); await p.route(/_astro\/.*\.js$/, (r) => r.abort());
    await p.goto(path); await p.waitForTimeout(17000); say(p.url(), await text(p)); await p.screenshot({ path: `${k.OUT}d-lost${path.slice(1, 4)}.png` });
  });
  await run('second-lost ' + path.slice(0, 6), 'android-360', async (p, say) => {
    await p.route(/_astro\/mount.*\.js$/, (r) => r.abort()); await p.goto(path); await p.waitForTimeout(2000); say(p.url(), await text(p));
  });
  await run('hangs ' + path.slice(0, 6), 'android-360', async (p, say) => {
    await p.route(/_astro\/.*\.js$/, () => {}); await p.goto(path, { waitUntil: 'commit' }); await p.waitForTimeout(17000); say(p.url(), await text(p));
  });
}
await run('status ok', 'android-360', async (p, say) => { await p.goto('/order-status/'); await p.waitForTimeout(900); say(await text(p)); });
await k.end();
