// tk-test-breaker, L4-1 part A: hostile and odd picture files. Does anything of the original leave the phone?
import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { URL, fill, huge, id, look, pick, picked, picture, pretend, uploads } from './help.mjs';

const MARK = 'ZQMARKERQZ';
const file = (name, buffer, mimeType = 'image/jpeg') => ({ name, mimeType, buffer });
const flat = (w, h, background = '#b5603a', channels = 3) => sharp({ create: { width: w, height: h, channels, background }, limitInputPixels: false });
const yarn = (w, h) => sharp({ create: { width: w, height: h, channels: 3, noise: { type: 'gaussian', mean: 140, sigma: 40 } }, limitInputPixels: false });
const segment = (marker, body) => {
  const b = Buffer.from(body, 'latin1');
  return Buffer.concat([Buffer.from([0xff, marker, (b.length + 2) >> 8, (b.length + 2) & 255]), b]);
};
/** A photo with a marker in every place where a file can hide words. */
async function loaded() {
  const jpeg = await yarn(1200, 900).withExif({ IFD0: { Make: MARK, Artist: MARK, ImageDescription: MARK }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '28/1 36/1 0/1' } }).jpeg().toBuffer();
  return Buffer.concat([
    jpeg.subarray(0, 2),
    segment(0xe1, `http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>${MARK}</x:xmpmeta>`),
    segment(0xed, `Photoshop 3.0\x008BIM\x04\x04\0\0\0\x10\x1c\x02\x78\0\x0a${MARK}`),
    segment(0xe2, `MPF\0${MARK}`),
    segment(0xeb, `JP\0\x01${MARK}`),
    segment(0xfe, `comment ${MARK}`),
    jpeg.subarray(2),
    Buffer.from(`trailer ${MARK} <script>alert(1)</script>`),
  ]);
}
/** The markers of a JPEG before the picture data. */
export function segments(b) {
  const out = [];
  for (let at = 2; at + 4 <= b.length; ) {
    out.push(b[at + 1]);
    if (b[at + 1] === 0xda) break;
    at += 2 + b.readUInt16BE(at + 2);
  }
  return out;
}
const send = (page) => id(page, 'send').click();
const status = async (page) => ({
  photos: await page.locator('[data-testid="request-form"] [data-testid="photo"]').count(),
  said: await id(page, 'photo-errors').innerText(),
});
const settled = async (page, ms = 60_000) => {
  await page.waitForTimeout(150);
  await expect(id(page, 'send')).not.toHaveAttribute('aria-busy', 'true', { timeout: ms });
};

test('nothing of the original leaves: EXIF, XMP, IPTC, MPF, comment, trailer, file name; also in the repeat after a lost answer', async ({ page, context }) => {
  const server = await pretend(context, (m, n) => (m.action === 'request.uploadPhoto' && n === 1 ? 'lost' : undefined));
  const log = [];
  page.on('console', (m) => log.push(m.text()));
  await page.goto(URL);
  await fill(page);
  const original = await loaded();
  expect(original.includes(MARK)).toBe(true);
  await pick(page, file(`${MARK}-home-in-delhi.jpg`, original), { name: `${MARK}.png`, mimeType: 'image/png', buffer: await flat(700, 500).png().withMetadata({ exif: { IFD0: { Make: MARK } } }).toBuffer() });
  await picked(page, 2);
  expect(await page.content()).not.toContain(MARK);
  await send(page);
  await expect(id(page, 'request-sent')).toBeVisible({ timeout: 30_000 });
  const all = uploads(server);
  expect(all).toHaveLength(3); // the first one twice
  expect(all[1].payload).toEqual(all[0].payload);
  for (const m of all) {
    const bytes = Buffer.from(m.payload.base64, 'base64');
    expect(bytes.includes(MARK)).toBe(false);
    expect(bytes.includes(original.subarray(-300_000, -299_936))).toBe(false); // the picture data is new
    const found = segments(bytes);
    expect(found.filter((s) => (s >= 0xe1 && s <= 0xef && s !== 0xe2) || s === 0xfe)).toEqual([]);
    expect(bytes.subarray(-2).toString('hex')).toBe('ffd9');
    expect(Object.keys(m.payload).sort()).toEqual(['base64', 'index', 'mime', 'requestId', 'uploadToken']);
  }
  expect(JSON.stringify(server.sent)).not.toContain(MARK);
  expect(log.join('\n')).not.toContain(MARK);
  expect(server.problems).toEqual([]);
  expect(server.outside).toEqual([]);
});

test('odd files, one by one: what arrives is a JPEG of what the preview showed, or the page says that it cannot read it', async ({ page, context, browserName }, info) => {
  test.setTimeout(240_000);
  const server = await pretend(context);
  const whole = await yarn(1200, 900).jpeg({ quality: 90 }).toBuffer();
  const svg = (inner, size = 'width="400" height="300"') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${size}>${inner}</svg>`);
  const broken = Buffer.from(whole);
  broken.fill(0x11, Math.floor(whole.length * 0.1));
  const cases = {
    'html named jpg': file('a.jpg', Buffer.from('<html><script>window.top.hacked=1</script></html>')),
    'svg with script and outside picture': file('a.svg', svg('<script>window.top.hacked=1</script><image href="https://evil.example/x.png" width="9" height="9"/><rect width="400" height="300" fill="red"/>'), 'image/svg+xml'),
    'svg without a size': file('b.svg', svg('<rect width="40" height="30"/>', ''), 'image/svg+xml'),
    'svg named png': file('c.png', svg('<rect width="40" height="30"/>'), 'image/png'),
    'svg with foreignObject': file('d.svg', svg('<foreignObject width="400" height="300"><div xmlns="http://www.w3.org/1999/xhtml">hello</div></foreignObject>'), 'image/svg+xml'),
    'png named jpg': file('p.jpg', await flat(300, 200).png().toBuffer()),
    'jpeg called text': file('p.txt', await flat(300, 200).jpeg().toBuffer(), 'text/plain'),
    'no type': file('photo', await flat(300, 200).jpeg().toBuffer(), ''),
    gif: file('g.gif', await flat(300, 200).gif().toBuffer(), 'image/gif'),
    'animated webp': file('w.webp', await sharp(await flat(300, 400).raw().toBuffer(), { raw: { width: 300, height: 400, channels: 3, pageHeight: 200 } }).webp({ loop: 0 }).toBuffer(), 'image/webp'),
    '1x1': file('1.png', await flat(1, 1).png().toBuffer(), 'image/png'),
    '20000 wide': file('wide.jpg', await flat(20000, 60).jpeg().toBuffer()),
    '20000 wide 1 high': file('line.png', await flat(20000, 1).png().toBuffer(), 'image/png'),
    cmyk: file('cmyk.jpg', await flat(400, 300, '#208040').toColourspace('cmyk').jpeg().toBuffer()),
    '16 bit png': file('p16.png', await flat(400, 300).toColourspace('rgb16').png().toBuffer(), 'image/png'),
    grey: file('grey.jpg', await flat(400, 300).greyscale().jpeg().toBuffer()),
    'all see-through': file('t.png', await flat(300, 200, { r: 0, g: 0, b: 0, alpha: 0 }, 4).png().toBuffer(), 'image/png'),
    'cut off after 60%': file('cut.jpg', whole.subarray(0, Math.floor(whole.length * 0.6))),
    'cut off after 5%': file('cut5.jpg', whole.subarray(0, Math.floor(whole.length * 0.05))),
    'only the header': file('head.jpg', whole.subarray(0, 700)),
    'picture data overwritten': file('broken.jpg', broken),
    'cut off png': file('cut.png', (await yarn(600, 400).png().toBuffer()).subarray(0, 60_000), 'image/png'),
  };
  const seen = {};
  for (const [name, f] of Object.entries(cases)) {
    await page.goto(URL);
    await fill(page);
    const before = uploads(server).length;
    await pick(page, f);
    await settled(page);
    const now = await status(page);
    seen[name] = { taken: now.photos === 1, said: now.said.replace(/\s+/g, ' ').slice(0, 60) };
    if (now.photos) {
      await send(page);
      await expect(id(page, 'request-sent').or(id(page, 'request-photos')).first()).toBeVisible({ timeout: 30_000 });
      const got = uploads(server)[before].payload.base64;
      const { width, height, format } = await look(got).metadata();
      const { channels } = await look(got).stats();
      const lower = await look(got).extract({ left: 0, top: Math.floor(height * 0.8), width, height: Math.max(1, Math.floor(height * 0.2)) }).toBuffer().then((b) => sharp(b).stats());
      Object.assign(seen[name], { size: `${width}x${height}`, format, mean: channels.map((c) => Math.round(c.mean)).join(','), lowerSpread: Math.round(lower.channels[0].stdev) });
    } else expect(now.said).toContain('We cannot read');
  }
  console.log(browserName, JSON.stringify(seen, null, 1));
  writeFileSync(info.outputPath('odd.json'), JSON.stringify(seen, null, 1));
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
  expect(server.problems).toEqual([]);
  expect(server.outside).toEqual([]);
});

test('the same photo five times, then five at once: five tokens, five uploads', async ({ page, context }) => {
  const server = await pretend(context);
  await page.goto(URL);
  await fill(page);
  const one = await picture();
  for (let i = 0; i < 5; i++) await pick(page, one); // without waiting
  await picked(page, 5);
  await send(page);
  await expect(id(page, 'request-sent')).toContainText('5 photos received.', { timeout: 30_000 });
  const all = uploads(server);
  expect(all.map((m) => m.payload.index)).toEqual([0, 1, 2, 3, 4]);
  expect(new Set(all.map((m) => m.payload.uploadToken)).size).toBe(5);
});

test('a file that changes or goes away on disk while it waits', async ({ page, context }, info) => {
  test.setTimeout(90_000);
  await pretend(context);
  await page.goto(URL);
  await fill(page);
  const first = info.outputPath('first.jpg');
  const later = info.outputPath('later.jpg');
  writeFileSync(first, (await huge()).buffer);
  writeFileSync(later, (await picture()).buffer);
  await id(page, 'photo-input').setInputFiles([first, later]);
  writeFileSync(later, (await picture('x', '#000000', 300, 300)).buffer);
  await settled(page);
  const now = await status(page);
  console.log('   changed on disk:', JSON.stringify(now));
  expect(now.photos === 2 || /cannot read one/.test(now.said)).toBe(true);
});

test('very large pictures: how long, how frozen, what comes out', async ({ page, context, browserName }, info) => {
  test.setTimeout(400_000);
  const server = await pretend(context);
  const write = async (name, maker) => {
    const path = info.outputPath(name);
    writeFileSync(path, await maker.toBuffer());
    return path;
  };
  const twelve = await yarn(4000, 3000).blur(1).jpeg({ quality: 92 }).toBuffer();
  const five = [1, 2, 3, 4, 5].map((n) => {
    const path = info.outputPath(`f${n}.jpg`);
    writeFileSync(path, twelve);
    return path;
  });
  const sets = {
    'five of 12 MP': five,
    '108 MP jpeg': [await write('108.jpg', yarn(12000, 9000).jpeg({ quality: 60 }))],
    '200 MP jpeg': [await write('200.jpg', flat(16320, 12240).jpeg({ quality: 80 }))],
    '900 MP png of few KB': [await write('bomb.png', flat(30000, 30000, '#ffffff').toColourspace('b-w').png({ compressionLevel: 9, palette: true, colours: 2 }))],
  };
  for (const [name, paths] of Object.entries(sets)) {
    await page.goto(URL);
    await fill(page);
    if (browserName === 'chromium') await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => {
      window.gap = 0;
      let last = performance.now();
      setInterval(() => { const now = performance.now(); window.gap = Math.max(window.gap, now - last); last = now; }, 20);
    });
    const from = Date.now();
    let crashed = false;
    page.once('crash', () => (crashed = true));
    await id(page, 'photo-input').setInputFiles(paths);
    await settled(page, 120_000);
    const gap = Math.round(await page.evaluate(() => window.gap));
    console.log(`   ${browserName} ${name}: ${Date.now() - from} ms, longest freeze ${gap} ms, crashed ${crashed}`, JSON.stringify(await status(page)));
  }
  expect(server.problems).toEqual([]);
});

test('a damaged photo is refused with "cannot read", and is not sent as a white or half picture', async ({ page, context, browserName }) => {
  const server = await pretend(context);
  await page.goto(URL);
  await fill(page);
  const whole = await yarn(1200, 900).jpeg({ quality: 90 }).toBuffer();
  const cut = whole.subarray(0, Math.floor(whole.length * 0.05));
  // Could the page have known? decode() says no for the damaged ones, and yes for good ones.
  const decodes = (b, type) => page.evaluate(async ([data, t]) => { const i = new Image(); i.src = `data:${t};base64,${data}`; await new Promise((d) => { i.onload = d; i.onerror = d; }); return i.decode().then(() => 'ok', (e) => e.name); }, [b.toString('base64'), type]);
  console.log(`   ${browserName} decode(): whole ${await decodes(whole, 'image/jpeg')}, 5% ${await decodes(cut, 'image/jpeg')}, 60% ${await decodes(whole.subarray(0, Math.floor(whole.length * 0.6)), 'image/jpeg')}, svg ${await decodes(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), 'image/svg+xml')}`);
  await pick(page, file('half-downloaded.jpg', cut));
  await settled(page);
  const now = await status(page);
  if (now.photos) {
    await page.screenshot({ path: `work/L4-1/tests/damaged-${browserName}.png` });
    await send(page);
    await expect(id(page, 'request-sent')).toBeVisible({ timeout: 20_000 });
    const { channels } = await look(uploads(server)[0].payload.base64).stats();
    console.log('   sent as a photo with mean colour', channels.map((c) => Math.round(c.mean)).join(), '| page says', (await id(page, 'request-sent').innerText()).match(/\d photos? received/)?.[0]);
  }
  expect(now).toMatchObject({ photos: 0 });
});
