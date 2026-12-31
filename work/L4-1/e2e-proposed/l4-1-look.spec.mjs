// L4-1: the ten states of the mockup at the widths that matter, also with text twice as large. With TK_SHOTS=1 one
// picture of each at 360 and 1280 px, and at 320 px with large text, goes to work/L4-1/screens/.
import { test, expect } from '@playwright/test';
import { URL, WORDS, creates, fill, id, no, notPhotos, pick, picked, picture, pretend, uploads } from './help.mjs';

const isUpload = (m) => m.action === 'request.uploadPhoto';
const COLOURS = ['#b5603a', '#6b7a5e', '#c99a44', '#6e2e33', '#4d3126', '#ede1cc'];
const some = (n) => Promise.all(COLOURS.slice(0, n).map((c, i) => picture(`${i}.jpg`, c)));
const go = async (page, n) => {
  await fill(page, { description: `${WORDS} It has a second sentence so that the text needs more than one line.` });
  if (n) await pick(page, ...(await some(n)));
  await picked(page, n);
  await id(page, 'send').click();
};

const STATES = {
  '01-ready': { do: async () => {} },
  '02-loading': { block: true, do: (p) => expect(p.getByText('Getting the form ready')).toBeVisible() },
  '03-photos': { do: async (p) => { await pick(p, ...(await some(3))); await picked(p, 3); } },
  '04-photo-problems': {
    // No real picture stays too large (l4-1-photos.spec.mjs), so the last one is made large here.
    init: () => {
      const real = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (done, ...rest) {
        const high = this.width < this.height;
        real.call(this, (blob) => done(high ? new Blob([blob, new Uint8Array(500_000)]) : blob), ...rest);
      };
    },
    do: async (p) => { await pick(p, notPhotos[0], await picture('high.jpg', '#111111', 300, 500), ...(await some(6))); await picked(p, 5); await expect(p.locator('#rq-photos-err .rq-err')).toHaveCount(3); },
  },
  '05-form-errors': { do: async (p) => { await id(p, 'field-phone').fill('12345'); await id(p, 'send').click(); await expect(p.locator('#rq-problem')).toBeVisible(); } },
  '05b-limit': { do: (p) => id(p, 'field-description').fill('Sample '.repeat(143).slice(0, 1000)) },
  '06-sending': { plan: (m) => (isUpload(m) && m.payload.index === 1 ? 120_000 : undefined), do: async (p) => { await go(p, 3); await expect(id(p, 'sending-text')).toContainText('photo 2 of 3'); } },
  '06b-sending-words': { plan: () => 120_000, do: async (p) => { await go(p, 0); await expect(id(p, 'sending-text')).toBeVisible(); } },
  '07-photo-failed': { plan: (m) => (isUpload(m) && m.payload.index === 1 ? no('SERVER') : undefined), do: async (p) => { await go(p, 3); await expect(id(p, 'retry-photo')).toBeVisible(); } },
  '07b-reloaded': { plan: (m) => (isUpload(m) && m.payload.index === 1 ? no('SERVER') : undefined), do: async (p) => { await go(p, 3); await expect(id(p, 'retry-photo')).toBeVisible(); await p.reload(); await expect(id(p, 'request-photos')).toBeVisible(); } },
  '08-sent': { do: async (p) => { await go(p, 3); await expect(id(p, 'request-sent')).toBeVisible(); await id(p, 'copy').click(); } },
  '09-no-answer': { plan: () => 'offline', do: async (p) => { await go(p, 2); await expect(id(p, 'retry')).toBeVisible({ timeout: 20_000 }); } },
  '10-too-many': { plan: () => no('RATE_LIMITED'), do: async (p) => { await go(p, 2); await expect(id(p, 'retry')).toBeVisible(); } },
  '11-known': { plan: () => no('INVALID_FIELD', { field: 'key' }), do: async (p) => { await go(p, 0); await expect(id(p, 'new-request')).toBeVisible(); } },
};

/** What sticks out of the screen, or is cut off inside its own box. */
const tooWide = () => {
  const wide = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > wide) out.push(`page ${document.documentElement.scrollWidth} > ${wide}`);
  for (const el of document.querySelectorAll('main *')) {
    if (el.closest('.rq-unseen, .rq-trap, .rq-bar, noscript, style, script')) continue;
    const box = el.getBoundingClientRect();
    if (box.width && (box.right > wide + 0.5 || box.left < -0.5)) out.push(`${el.tagName}.${el.className} ${Math.round(box.left)}..${Math.round(box.right)}`);
    if (['BUTTON', 'A', 'LABEL'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth) out.push(`cut: ${el.tagName} ${el.textContent.slice(0, 40)}`);
  }
  return out;
};
/** "WhatsApp" on two lines, cut inside the word. */
const broken = () => {
  const out = [];
  const walk = document.createTreeWalker(document.querySelector('#request-page'), NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode()); )
    for (const m of node.data.matchAll(/WhatsApp|connection|receiv\w+|ready/g)) {
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(node.data);
    }
  return out;
};
const small = () =>
  [...document.querySelectorAll('main button, main input, main textarea, main a[href]')]
    .filter((el) => !el.closest('.rq-trap, noscript'))
    .map((el) => [el, el.getBoundingClientRect()])
    .filter(([, b]) => b.width && (b.width < 43.9 || b.height < 43.9))
    .map(([el, b]) => `${el.tagName} ${el.textContent.slice(0, 30)} ${Math.round(b.width)}x${Math.round(b.height)}`);

for (const [name, s] of Object.entries(STATES))
  test(`${name}: fits 320, 360, 412, 768 and 1280 px, also with text twice as large`, async ({ page, context }, info) => {
    test.setTimeout(60_000);
    const server = await pretend(context, s.plan);
    if (s.init) await page.addInitScript(s.init);
    if (s.block) await page.route('**/_astro/*.js', (r) => r.abort());
    await page.goto(URL);
    await s.do(page);
    await expect(page.locator('h1:visible')).toHaveCount(1);
    for (const text of ['100%', '200%'])
      for (const width of [320, 360, 412, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
        expect(await page.evaluate(tooWide), `${width} px, text ${text}`).toEqual([]);
        expect(await page.evaluate(broken), `${width} px, text ${text}`).toEqual([]);
        expect(await page.evaluate(small), `${width} px, text ${text}`).toEqual([]);
        if (process.env.TK_SHOTS && info.project.name === 'android-small' && ((text === '100%' && (width === 360 || width === 1280)) || (width === 320 && text === '200%')))
          await page.locator('main').screenshot({ path: `work/L4-1/screens/${name}-${width}${text === '200%' ? '-text200' : ''}.jpg`, type: 'jpeg', quality: 60, scale: 'css' });
      }
    expect(server.problems).toEqual([]);
  });

test('nothing moves for someone who asked for less motion, and a word says what goes on', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const server = await pretend(context, STATES['06-sending'].plan);
  await page.goto(URL);
  await STATES['06-sending'].do(page);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
  await expect(id(page, 'photo').nth(1)).toContainText('Sending');
  expect([creates(server).length, uploads(server).length]).toEqual([1, 2]);
});
