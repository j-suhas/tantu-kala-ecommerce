// The forms with the settings of the brief, and photos in each of the eight ways a camera can note its turn.
import sharp from 'sharp';
import { test, expect, id } from './kit.mjs';
import { picture, pick, picked, notPhotos, huge, look } from './photos.mjs';
const fill = async (page, more = {}) => { for (const [k, v] of Object.entries({ description: 'मोर, निळा रंग 🦚', name: 'आशा नमुना', phone: '+91 90000 00001', ...more })) await id(page, `field-${k}`).fill(v); };
const done = async (page, s, n = 1) => { await id(page, 'send').click(); await expect(id(page, 'request-sent')).toBeVisible({ timeout: 25_000 }); expect(s.rows('Requests')).toHaveLength(n); expect(s.broken).toEqual([]); };
test('eight turns of the camera', async ({ page, s }) => {
  test.setTimeout(120_000); const files = [];
  for (let o = 1; o <= 8; o++) { // upright: red on top, green at the left below. Stored turned, with the note.
    const up = await sharp({ create: { width: 300, height: 200, channels: 3, background: '#0000ff' } }).composite([{ input: { create: { width: 300, height: 50, channels: 3, background: '#ff0000' } }, left: 0, top: 0 }, { input: { create: { width: 60, height: 150, channels: 3, background: '#00ff00' } }, left: 0, top: 50 }]).png().toBuffer();
    let t = sharp(up); if (o === 2) t = t.flop(); if (o === 3) t = t.rotate(180); if (o === 4) t = t.flip(); if (o === 5) t = sharp(await t.flop().png().toBuffer()).rotate(90).flop().flip(); if (o === 6) t = t.rotate(270); if (o === 7) t = sharp(await t.flop().png().toBuffer()).rotate(90); if (o === 8) t = t.rotate(90);
    if (o === 5) t = sharp(await sharp(up).rotate(90).png().toBuffer()).flop(); if (o === 7) t = sharp(await sharp(up).rotate(270).png().toBuffer()).flop();
    files.push({ name: `o${o}.jpg`, mimeType: 'image/jpeg', buffer: await sharp(await t.png().toBuffer()).withMetadata({ orientation: o }).jpeg({ quality: 95 }).toBuffer() });
  }
  const at = async (buf) => { const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true }); const c = (x, y) => { const i = (y * info.width + x) * info.channels; return ['r', 'g', 'b'][[...data.subarray(i, i + 3)].indexOf(Math.max(...data.subarray(i, i + 3)))]; }; return `${info.width}x${info.height} ${c(150, 10)}${c(20, 150)}${c(250, 150)}`; };
  for (const half of [files.slice(0, 4), files.slice(4)]) {
    await page.goto('/custom-order/'); await fill(page); await pick(page, ...half); await picked(page, 4); const n = s.rows('Requests').length; s.clearCache(); await done(page, s, n + 1);
    const mine = s.g.drive.filter((f) => f.bytes && f.name.startsWith(s.rows('Requests').at(-1).id));
    for (const [i, f] of mine.entries()) { const want = await at(await sharp(half[i].buffer).rotate().toBuffer()); const got = await at(f.bytes); console.log(half[i].name, got, got === want ? 'right' : `WRONG, wanted ${want}`); expect.soft(got).toBe(want); }
  }
});
test('many files at once, wrong kinds between them', async ({ page, s }) => {
  await page.goto('/custom-order/'); await fill(page);
  await pick(page, notPhotos[0], await picture('1.jpg', '#aa3311'), notPhotos[1], await picture('2.jpg', '#11aa33'), await huge(), await picture('4.jpg'), await picture('5.jpg', '#123456'), await picture('6.jpg', '#654321'), await picture('7.jpg'));
  await picked(page, 5); console.log((await page.locator('fieldset, [role=group]').first().innerText()).replace(/\n+/g, ' | ').slice(0, 500));
  await done(page, s); console.log(s.rows('Requests')[0].name, s.rows('Requests')[0].phone, s.g.drive.filter((f) => f.bytes).length);
});
for (const [name, use] of [['forced colours', { contextOptions: { forcedColors: 'active' } }], ['dark', { colorScheme: 'dark' }], ['calm', { contextOptions: { reducedMotion: 'reduce' } }], ['Instagram', { userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0 Mobile Safari/537.36 Instagram 334.0.0.42.95 Android' }], ['no script', { javaScriptEnabled: false }]])
  test.describe(name, () => { test.use(use); test('both forms', async ({ page, s }) => {
    for (const p of ['custom-order', 'bulk-order']) { await page.goto(`/${p}/`); if (name === 'no script') { console.log(p, (await page.locator('main').innerText()).replace(/\n+/g, ' | ').slice(0, 700)); continue; }
      await fill(page, p === 'bulk-order' ? { pieces: '40 small rakhis', quantity: '40' } : {}); await page.waitForTimeout(600); s.clearCache(); await done(page, s, p === 'bulk-order' ? 2 : 1); }
  }); });
test('storage blocked, and a translated page', async ({ page, s }) => {
  await page.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('no', 'SecurityError'); } }); });
  await page.goto('/custom-order/'); await fill(page);
  await page.evaluate(() => { const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT); const all = []; while (w.nextNode()) if (w.currentNode.data.trim()) all.push(w.currentNode); for (const n of all) { const f = document.createElement('font'); f.textContent = n.data + ' ' + 'मराठी शब्द '.repeat(Math.ceil(n.data.length * 0.04)); n.replaceWith(f); } });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); expect.soft(wide).toBeLessThanOrEqual(1);
  await pick(page, await picture()); await picked(page, 1); await page.waitForTimeout(600); await done(page, s); console.log((await page.locator('main').innerText()).replace(/\n+/g, ' | ').slice(0, 260));
});
test('requests switched off in the script, day full, tabs broken', async ({ page, s }) => {
  const say = async (l) => { await page.goto('/custom-order/'); await page.evaluate(() => sessionStorage.clear()); await page.reload(); await fill(page); await id(page, 'send').click(); await page.waitForTimeout(400); await expect(id(page, 'request-sending')).toHaveCount(0, { timeout: 45_000 }); console.log(`${l}: ${(await page.locator('main').innerText()).replace(/\n+/g, ' | ').slice(0, 420)}`); };
  s.g.props.REQUESTS_OPEN = 'false'; await say('off'); s.g.props.REQUESTS_OPEN = 'true';
  s.sheet('Requests').rows[0][1] = 'renamed'; await say('first row changed'); console.log(s.g.mail.map((m) => m[1])); s.sheet('Requests').rows[0][1] = 'key'; await say('put right');
});
