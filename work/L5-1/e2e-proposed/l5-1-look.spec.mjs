// L5-1: the states of the mockup at the widths that matter, also with text twice as large. With TK_SHOTS=1 one picture
// of each at 360 and 1280 px, and at 320 px with large text, goes to work/L5-1/screens/.
import { test, expect } from '@playwright/test';
import { NUMBER, OLD_REF, REF, URL, example, fault, id, is, look, open, pretend, shipped, uncovered } from './help.mjs';

const answered = (reply) => ({ plan: () => reply, do: (p) => look(p), at: 'h2' });
const refused = (reply, ref) => ({ plan: () => reply, do: (p) => look(p, ref), at: '[role="alert"]' });
const STATES = {
  '01-form': { do: async () => {} },
  '02-checking': { plan: () => 'silent', do: async (p) => { await look(p); await expect(id(p, 'check')).toHaveText('Checking'); } },
  '03-placed': answered(is('Placed')),
  '04-payment-claimed': answered(is('Payment claimed')),
  '05-paid': answered(is('Paid')),
  '06-in-making': answered(is('In making')),
  '07-shipped-link': answered(shipped({ courier: 'DTDC', trackingUrl: `https://www.dtdc.com/track?no=${NUMBER}` })),
  '08-shipped-no-link': answered(shipped({ courier: 'India Post Speed Post', trackingUrl: 'https://www.indiapost.gov.in/' })),
  '08b-longest': answered(shipped({ courier: 'W'.repeat(60), trackingNumber: `${'W'.repeat(39)}1` })),
  '09-delivered': answered(is('Delivered')),
  '10-cancelled': answered(is('Cancelled')),
  '11-expired': answered(is('Expired')),
  '12-not-found': refused(example('wrong phone')),
  '12b-not-found-old': refused(example('wrong phone'), OLD_REF),
  '13-field-errors': { do: async (p) => { await id(p, 'field-phone').fill('12345'); await id(p, 'check').click(); await expect(p.locator('.co-err')).toHaveCount(2); } },
  '14-too-many': refused(example('right details inside the block')),
  '15-no-answer': { ...refused('offline'), slow: true },
  '15b-fault': refused(fault(true)),
  '15c-closed': refused(fault(false)),
  '16-loading': { block: true, do: (p) => expect(id(p, 'check')).toBeDisabled() },
};

/** What sticks out of the screen, or is cut off inside its own box. */
const tooWide = () => {
  const wide = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > wide) out.push(`page ${document.documentElement.scrollWidth} > ${wide}`);
  for (const el of document.querySelectorAll('header *, main *')) {
    if (el.closest('.co-unseen, noscript, style, script')) continue;
    const box = el.getBoundingClientRect();
    if (box.width && (box.right > wide + 0.5 || box.left < -0.5)) out.push(`${el.tagName}.${el.className} ${Math.round(box.left)}..${Math.round(box.right)}`);
    if (['BUTTON', 'A', 'LABEL', 'H1', 'H2'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth) out.push(`cut: ${el.tagName} ${el.textContent.slice(0, 40)}`);
  }
  return out;
};
/** A word cut in two by the end of a line. */
const broken = () => {
  const out = [];
  const walk = document.createTreeWalker(document.querySelector('#status'), NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode()); )
    for (const m of node.data.matchAll(/[A-Za-z]{4,20}/g)) {
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(m[0]);
    }
  return out;
};
const small = () =>
  [...document.querySelectorAll('header a, main button, main input, main a[href]')]
    .filter((el) => !el.closest('noscript'))
    .map((el) => [el, el.getBoundingClientRect()])
    .filter(([, b]) => b.width && (b.width < 43.9 || b.height < 43.9))
    .map(([el, b]) => `${el.tagName} ${el.textContent.slice(0, 30)} ${Math.round(b.width)}x${Math.round(b.height)}`);

for (const [name, s] of Object.entries(STATES))
  test(`${name}: fits 320, 360, 412, 768 and 1280 px, also with text twice as large`, async ({ page, context }, info) => {
    test.setTimeout(90_000);
    await pretend(context, s.plan ?? (() => is('Placed')));
    if (s.block) {
      await page.route('**/_astro/*.js', (r) => r.abort());
      await page.goto(URL);
    } else await open(page);
    await s.do(page);
    if (s.at) await expect(page.locator(`#status ${s.at}`)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('h1:visible')).toHaveCount(1);
    for (const text of ['100%', '200%'])
      for (const width of [320, 360, 412, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
        expect(await page.evaluate(tooWide), `${width} px, text ${text}`).toEqual([]);
        if (name !== '08b-longest') expect(await page.evaluate(broken), `${width} px, text ${text}`).toEqual([]);
        expect(await page.evaluate(small), `${width} px, text ${text}`).toEqual([]);
        if (process.env.TK_SHOTS && info.project.name === 'android-small' && ((text === '100%' && (width === 360 || width === 1280)) || (width === 320 && text === '200%')))
          await page.screenshot({ fullPage: true, path: `work/L5-1/screens/${name}-${width}${text === '200%' ? '-text200' : ''}.jpg`, type: 'jpeg', quality: 60, scale: 'css' });
      }
  });

// Size is set before the question, so that the page itself has to bring the heading into view.
for (const [width, height, text] of [[320, 568, '200%'], [360, 640, '200%'], [640, 320, '200%'], [360, 640, '100%'], [1280, 720, '200%']])
  for (const [what, reply, at] of [['a status', shipped(), 'h2'], ['not found', example('wrong phone'), '[role="alert"] strong'], ['too many', example('sixth wrong try, order exists'), '[role="alert"] strong']])
    test(`${what} at ${width} x ${height}, text ${text}: the heading that has the focus is seen in full`, async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await pretend(context, () => reply);
      await open(page);
      await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
      await look(page);
      const heading = page.locator(`#status ${at}`);
      await expect(heading).toBeVisible();
      await expect(page.locator(at === 'h2' ? '#os-result' : '#co-problem')).toBeFocused();
      expect(await uncovered(heading)).toBe(true);
    });

test('a wrong field is brought into view with its label', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await pretend(context, () => is('Placed'));
  await open(page);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await id(page, 'check').click();
  await expect(id(page, 'field-ref')).toBeFocused();
  await expect(id(page, 'field-ref')).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(550); // two taps at one place within half a second are one
  await id(page, 'field-ref').fill(REF);
  await id(page, 'check').click();
  await expect(id(page, 'field-phone')).toBeFocused();
  await expect(id(page, 'field-phone')).toBeInViewport({ ratio: 1 });
});

test('nothing moves for someone who asked for less motion, and a word says what goes on', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pretend(context, () => 'silent');
  await open(page);
  await look(page);
  await expect(id(page, 'check')).toHaveText('Checking');
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
});

test('text and lines can be read: measured contrast', async ({ page, context }) => {
  const replies = [shipped({ trackingUrl: 'https://www.dtdc.com/' }), is('Payment claimed'), example('wrong phone')];
  await pretend(context, (m, n) => replies[n - 1]);
  await open(page);
  const weak = () => {
    const rgb = (c) => c.match(/[\d.]+/g).map(Number);
    const light = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
    const behind = (el) => { for (; el; el = el.parentElement) { const c = rgb(getComputedStyle(el).backgroundColor); if (c[3] !== 0) return c; } return [255, 255, 255]; };
    return [...document.querySelectorAll('header *, main *')].filter((el) => el.getClientRects().length && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()))
      .map((el) => { const [a, b] = [light(rgb(getComputedStyle(el).color)), light(behind(el))].sort((x, y) => y - x); return [(a + 0.05) / (b + 0.05), el.textContent]; })
      .filter(([c]) => c < 4.5);
  };
  expect(await page.evaluate(weak)).toEqual([]);
  for (const _ of replies) {
    await look(page);
    await expect(page.locator('#status :is(h2, [role="alert"])')).toBeVisible();
    await page.waitForTimeout(200);
    expect(await page.evaluate(weak)).toEqual([]);
    if (await id(page, 'another').count()) await id(page, 'another').click();
  }
});
