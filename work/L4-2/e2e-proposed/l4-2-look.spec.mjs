// L4-2: the states of the mockup at the widths that matter, also with text twice as large. With TK_SHOTS=1 one picture
// of each at 360 and 1280 px, and at 320 px with large text, goes to work/L4-2/screens/.
import { test, expect } from '@playwright/test';
import { A, B, BULK, OUT, id, isUpload, line, many, no, pick, picked, picture, pretend, send, setBag, who } from './help.mjs';

const TWO = [{ slug: A.slug, qty: 12, personalisation: { initials: 'AB' } }, { slug: B.slug, qty: 10 }];
const go = async (page, n) => {
  await who(page, { description: 'Name tags for each guest. Sample words.' });
  if (n) await pick(page, ...(await Promise.all(['#b5603a', '#6b7a5e'].slice(0, n).map((c, i) => picture(`${i}.jpg`, c)))));
  await picked(page, n);
  await send(page);
};
const STATES = {
  '01-from-bag': { bag: TWO, do: async () => {} },
  '01b-gone-sold-out-changed': {
    bag: [{ slug: 'sample-gone', qty: 5 }, { slug: OUT.slug, qty: 3 }, TWO[0]],
    do: async (p, c) => { await line(p, 2).getByTestId('line-qty').fill('1500'); await line(p, 2).getByTestId('line-qty').blur(); await setBag(await c.newPage(), TWO); await expect(id(p, 'fill-again')).toBeVisible(); await p.bringToFront(); },
  },
  '01c-53-kinds': { bag: many(53), shots: false, do: (p) => expect(id(p, 'bulk-line')).toHaveCount(50) },
  '02-no-bag': { do: async () => {} },
  '03-form-errors': { bag: TWO, do: async (p) => { await id(p, 'field-quantity').fill('0'); await send(p); await expect(p.locator('#rq-problem')).toBeVisible(); } },
  '04-sending': { bag: TWO, plan: (m) => (isUpload(m) ? 120_000 : undefined), do: async (p) => { await go(p, 2); await expect(id(p, 'sending-text')).toContainText('photo 1 of 2'); } },
  '04b-photo-failed': { bag: TWO, plan: (m) => (isUpload(m) && m.payload.index === 1 ? no('SERVER') : undefined), do: async (p) => { await go(p, 2); await expect(id(p, 'retry-photo')).toBeVisible(); } },
  '05-sent': { bag: TWO, do: async (p) => { await go(p, 0); await expect(id(p, 'request-sent')).toBeVisible(); } },
  '06-no-answer': { bag: TWO, plan: () => 'offline', do: async (p) => { await go(p, 0); await expect(id(p, 'retry')).toBeVisible({ timeout: 20_000 }); } },
  '07-loading': { block: true, do: (p) => expect(p.getByText('Getting the form ready')).toBeVisible() },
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
  // A number of four digits has to fit into its field.
  for (const el of document.querySelectorAll('.rq-stepper input')) if (el.scrollWidth > el.clientWidth + 1) out.push(`number cut: ${el.value}`);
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
    test.setTimeout(90_000);
    const server = await pretend(context, s.plan);
    if (s.bag) await setBag(page, s.bag);
    if (s.block) await page.route('**/_astro/*.js', (r) => r.abort());
    await page.goto(BULK);
    await s.do(page, context);
    await expect(page.locator('h1:visible')).toHaveCount(1);
    for (const text of ['100%', '200%'])
      for (const width of [320, 360, 412, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
        expect(await page.evaluate(tooWide), `${width} px, text ${text}`).toEqual([]);
        expect(await page.evaluate(small), `${width} px, text ${text}`).toEqual([]);
        if (process.env.TK_SHOTS && s.shots !== false && info.project.name === 'android-small' && ((text === '100%' && (width === 360 || width === 1280)) || (width === 320 && text === '200%'))) {
          for (const img of await page.locator('.rq-line img').all()) await img.scrollIntoViewIfNeeded();
          await page.locator('main').screenshot({ path: `work/L4-2/screens/${name}-${width}${text === '200%' ? '-text200' : ''}.jpg`, type: 'jpeg', quality: 60, scale: 'css' });
        }
      }
    expect(server.problems).toEqual([]);
  });
