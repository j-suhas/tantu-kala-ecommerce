// SHOP-FIX: every control of the shop pages works on every device. The numbers are those of work/SHOP-FIX/findings.md.
// "-device" in the name lets it run on android-small, iphone and desktop in CI (playwright.config.mjs).
import { test, expect } from '@playwright/test';
import taxonomy from '../src/config/taxonomy.mjs';
import { LISTED, ON_SALE, onSale, path } from './shop.mjs';

const ALL = LISTED.length;
const inType = (t) => LISTED.filter((p) => p.tags.includes(`type:${t.slug}`)).length;
const inOccasion = (o) => LISTED.filter((p) => p.tags.includes('occasion:any') || p.tags.includes(`occasion:${o.slug}`)).length;
/** The type with the fewest pieces, an occasion with pieces and one without. */
const FEW = taxonomy.types.filter(inType).sort((a, b) => inType(a) - inType(b))[0];
const BUSY = [...taxonomy.occasions].sort((a, b) => inOccasion(b) - inOccasion(a))[0];
const NONE = taxonomy.occasions.filter((o) => !inOccasion(o));

const cards = (page) => page.locator('[data-shop-grid] [data-slug]:not([hidden])');
const toggle = (page) => page.getByTestId('filter-toggle');
const ready = (page) => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
async function openShop(page, at = '/shop/') {
  await page.goto(at);
  await ready(page);
  await toggle(page).click();
  await expect(page.getByTestId('sort')).toBeVisible();
}
const count = (page) => page.locator('#cart-count');
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v2') ?? '[]'));

test.describe('header menu', () => {
  const menu = (page) => page.locator('details.menu');
  const isOpen = (page) => menu(page).evaluate((m) => m.open);
  test.beforeEach(async ({ page }) => {
    await page.goto('/about/');
    await page.getByTestId('menu-button').click();
    expect(await isOpen(page)).toBe(true);
  });

  test('1: closes on a press outside, not on a press on its own ground', async ({ page }) => {
    const box = await page.locator('.menu-panel').boundingBox();
    await page.mouse.click(box.x + 4, box.y + 4);
    expect(await isOpen(page)).toBe(true);
    await page.mouse.click(box.x + 20, box.y + box.height + 60);
    await expect.poll(() => isOpen(page)).toBe(false);
  });

  test('1, N10: closes when the focus goes on, and Escape works wherever the focus is', async ({ page }) => {
    await page.getByTestId('cart-link').focus();
    await expect.poll(() => isOpen(page)).toBe(false);
    await page.getByTestId('menu-button').click();
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Escape');
    expect(await isOpen(page)).toBe(false);
    await expect(page.getByTestId('menu-button')).toBeFocused();
  });

  test('1: is closed when the page comes back from the memory of the browser', async ({ page }) => {
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    expect(await isOpen(page)).toBe(false);
  });

  test('1: its links still work with one press', async ({ page }) => {
    await page.locator('.menu-panel').getByRole('link', { name: 'Shop', exact: true }).click();
    await expect(page).toHaveURL(/\/shop\/$/);
  });
});

test.describe('filter and sort', () => {
  test('2: the topic of the page is not counted, a choice is, and "Clear all" gives the page back', async ({ page }) => {
    await page.goto(`/shop/${FEW.slug}/`);
    await expect(toggle(page)).toHaveText('Filter and sort');
    await openShop(page, `/shop/${FEW.slug}/`);
    await expect(page.getByTestId('clear-all')).toHaveCount(0);
    const o = taxonomy.occasions.find((x) => LISTED.some((p) => p.tags.includes(`type:${FEW.slug}`) && (p.tags.includes('occasion:any') || p.tags.includes(`occasion:${x.slug}`))));
    test.skip(!o, 'no piece with both');
    await page.getByTestId(`chip-occasion-${o.slug}`).click();
    await expect(toggle(page)).toHaveText('Filter and sort (1)');
    await page.getByTestId('clear-all').click();
    await expect(toggle(page)).toHaveText('Filter and sort');
    await expect(page).toHaveURL(new RegExp(`/shop/${FEW.slug}/$`));
    await expect(cards(page)).toHaveCount(inType(FEW));
    await expect(toggle(page)).toBeFocused(); // N2
  });

  for (const js of [true, false]) {
    test(`3: an occasion without pieces says so and shows one way on, JavaScript ${js ? 'on' : 'off'}`, async ({ browser, baseURL }) => {
      test.skip(!NONE.length, 'every occasion has pieces');
      const page = await (await browser.newContext({ javaScriptEnabled: js, baseURL })).newPage();
      for (const o of NONE) {
        await page.goto(`/occasions/${o.slug}/`);
        if (js) await ready(page);
        const empty = page.getByTestId('empty-state');
        await expect(empty.getByRole('heading')).toHaveText(`No pieces for ${o.label} yet`);
        await expect(toggle(page)).toHaveCount(0);
        await expect(page.locator('main')).not.toContainText(/filter|Showing 0|matches/i);
        await expect(empty.locator('.sh-btn')).toHaveCount(1);
      }
      await page.getByTestId('empty-state').locator('.sh-btn').click();
      await expect(page).toHaveURL(/\/shop\/$/);
      await expect(cards(page)).toHaveCount(ALL);
      await page.context().close();
    });
  }

  test('N1: a choice, reload, Back: every piece is there again', async ({ page }) => {
    await openShop(page);
    await page.getByTestId(`chip-type-${FEW.slug}`).click();
    await expect(cards(page)).toHaveCount(inType(FEW));
    await page.reload();
    await ready(page);
    await page.goBack();
    await expect(cards(page)).toHaveCount(ALL);
    await expect(page.getByTestId('live')).toContainText(`${ALL} piece`);
    await expect(page.locator('main h1')).toHaveText('Shop');
  });

  test('N2: after a button of the empty list the focus stays at the filter', async ({ page }) => {
    test.skip(!NONE.length, 'every occasion has pieces');
    await page.goto(`/shop/?type=${FEW.slug}&occasion=${NONE[0].slug}`);
    await ready(page);
    await page.getByTestId('empty-state').getByRole('link', { name: 'Clear all' }).click();
    await expect(cards(page)).toHaveCount(ALL);
    await expect(toggle(page)).toBeFocused();
  });

  test('N3: a sort that is not offered is "Featured"', async ({ page }) => {
    test.skip(LISTED.some((p) => p.addedOn), '"Newest" is offered');
    await openShop(page, '/shop/?sort=new');
    await expect(page.getByTestId('sort')).toHaveValue('featured');
  });

  test('N4: without JavaScript a chip opens a page that holds what it says', async ({ browser, baseURL }) => {
    const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage();
    await page.goto(`/shop/${FEW.slug}/`);
    await toggle(page).click();
    await page.getByTestId(`chip-occasion-${BUSY.slug}`).click();
    await expect(page).toHaveURL(new RegExp(`/occasions/${BUSY.slug}/$`));
    await expect(cards(page)).toHaveCount(inOccasion(BUSY));
    await page.context().close();
  });

  test('N7: the topic of a page taken off opens the page of the new address', async ({ page }) => {
    await openShop(page, `/occasions/${BUSY.slug}/`);
    await page.getByTestId(`chip-occasion-${BUSY.slug}`).click();
    await expect(page).toHaveURL(/\/shop\/$/);
    await expect(page.locator('main h1')).toHaveText('Shop');
  });

  test('N8: a link inside the page does not undo the choice', async ({ page }) => {
    await openShop(page);
    await page.getByTestId(`chip-type-${FEW.slug}`).click();
    await expect(cards(page)).toHaveCount(inType(FEW));
    await page.locator('.skip-link').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await expect(cards(page)).toHaveCount(inType(FEW));
    await expect(toggle(page)).toHaveText('Filter and sort (1)');
  });
});

test.describe('add to cart', () => {
  const add = (page) => page.locator('#add-btn');
  const help = (page) => page.getByTestId('add-help');

  test('4: the message is one line with the longest name, and says that it was added', async ({ page }) => {
    const p = [...ON_SALE].sort((a, b) => b.name.length - a.name.length)[0];
    for (const [width, size] of [[320, 16], [320, 32], [360, 16]]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(path(p));
      await page.addStyleTag({ content: `html { font-size: ${size}px !important; }` });
      await add(page).click();
      const toast = page.locator('#toast');
      await expect(toast).toContainText(`${p.name} added to cart`);
      const box = await toast.evaluate((t) => {
        const [r, words] = [t.getBoundingClientRect(), t.lastElementChild.getBoundingClientRect()];
        return { lines: r.height / parseFloat(getComputedStyle(t).lineHeight), in: r.left >= 0 && r.right <= innerWidth, words: words.right <= r.right && words.width > 0 };
      });
      expect(box.lines, `${width} px, text ${size}`).toBeLessThan(2.1); // one line and the space around it
      expect(box, `${width} px, text ${size}`).toMatchObject({ in: true, words: true });
      await page.evaluate(() => localStorage.clear());
    }
  });

  test('5: a quick second press counts once and the button says so; a later press counts; plus and minus stay exact', async ({ page }) => {
    const [p] = onSale();
    await page.goto(path(p));
    await expect(add(page)).toBeEnabled();
    const height = await add(page).evaluate((b) => b.offsetHeight);
    // Both presses in the page, so a slow test computer cannot spread them.
    await add(page).evaluate((b) => { b.click(); setTimeout(() => b.click(), 300); });
    await expect(add(page)).toHaveText('Added');
    expect(await add(page).evaluate((b) => b.offsetHeight)).toBe(height);
    await expect(add(page)).toHaveText('Add to cart');
    expect(await stored(page)).toEqual([{ slug: p.slug, qty: 1 }]);
    await add(page).click();
    await expect(count(page)).toHaveText('2');
    await page.evaluate(() => { for (let i = 0; i < 4; i++) document.getElementById('qty-inc').click(); document.getElementById('qty-dec').click(); });
    await expect(page.locator('#qty')).toHaveValue('4');
  });

  test('6: the script does not come: after a moment there is a way to order', async ({ page }) => {
    const [p] = onSale();
    await page.route('**/_astro/*.js', (r) => r.abort());
    await page.goto(path(p));
    await expect(help(page)).toBeHidden();
    await expect(help(page)).toBeVisible({ timeout: 9000 });
    const href = await help(page).getByRole('link').getAttribute('href');
    expect(decodeURIComponent(href)).toContain(`I would like to order ${p.name}`);
  });

  test('6: the script works: the help never shows', async ({ page }) => {
    const [p] = onSale();
    await page.goto(path(p));
    await expect(add(page)).toBeEnabled();
    await page.waitForTimeout(6500);
    await expect(help(page)).toBeHidden();
  });

  test('N6: storage is blocked: it does not say "added", it shows the way to order', async ({ page }) => {
    const [p] = onSale();
    await page.addInitScript(() => {
      for (const area of ['localStorage', 'sessionStorage']) Object.defineProperty(window, area, { get() { throw new DOMException('blocked', 'SecurityError'); } });
    });
    await page.goto(path(p));
    await add(page).click();
    await expect(page.locator('#toast')).toHaveText('This browser cannot keep a cart.');
    await expect(help(page)).toBeVisible();
  });
});

test.describe('7: the cart icon', () => {
  const HOUR = 3_600_000;
  const order = (more = {}) => ({
    ref: 'TK-261231-AAAA', total: 389, status: 'Placed', claimToken: 'A'.repeat(22), firstSent: Date.now() - HOUR, serverTime: new Date().toISOString(), ...more,
  });
  const show = async (page, record) => {
    await page.goto('/robots.txt');
    await page.evaluate((r) => localStorage.setItem('tk_last_order_v2', r), JSON.stringify(record));
    await page.goto('/about/');
    await page.waitForTimeout(600);
  };
  const dot = (page) => page.getByTestId('unpaid-dot');
  const link = (page) => page.getByTestId('cart-link');

  test('an unpaid order: a dot, and the name of the link says it, also next to a number', async ({ page }) => {
    await show(page, order());
    await expect(dot(page)).toBeVisible();
    await expect(link(page)).toHaveAttribute('aria-label', 'Cart, one order not paid yet');
    const [p] = onSale();
    await page.goto(path(p));
    await page.locator('#add-btn').click();
    await expect(link(page)).toHaveAttribute('aria-label', 'Cart, 1 item, one order not paid yet');
    await expect(dot(page)).toBeVisible();
    // It leads to the pay screen.
    await link(page).click();
    await expect(page.getByTestId('order-ref')).toHaveText('TK-261231-AAAA');
  });

  test('no dot without an order that can still be paid', async ({ page }) => {
    for (const [why, record] of Object.entries({
      paid: order({ status: 'Payment claimed' }), 'she said that she paid': order({ claimed: 0 }), 'more than 72 hours old': order({ firstSent: Date.now() - 73 * HOUR }),
      'not an order': { ref: 'x' }, nothing: null,
    })) {
      await show(page, record);
      await expect(dot(page), why).toBeHidden();
      await expect(link(page), why).toHaveAttribute('aria-label', 'Cart');
    }
    // The header never takes a record away: only the cart does (privacy page).
    await show(page, order({ firstSent: Date.now() - 200 * HOUR }));
    expect(await page.evaluate(() => localStorage.getItem('tk_last_order_v2'))).not.toBeNull();
  });
});

test('N5, N11: "Copy" says that it worked, or how to copy by hand', async ({ page }) => {
  await page.addInitScript(() => {
    window.refuse = false;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { if (window.refuse) throw new Error('no'); } } });
  });
  await page.goto('/contact/');
  const copy = page.locator('#copy-email');
  await expect(page.locator('#copy-email-done')).toBeEmpty();
  await copy.click();
  await expect(copy).toHaveText('Copied');
  await expect(page.locator('#copy-email-done')).toHaveText('Copied');
  await expect(copy).toHaveText('Copy');
  await page.evaluate(() => (window.refuse = true));
  await copy.click();
  await expect(page.locator('#copy-email-done')).toHaveText('This browser did not copy it. The address is marked, so you can copy it.');
  expect(await page.evaluate(() => getSelection().toString())).toBe(await copy.getAttribute('data-email'));
});

test('N9: small photos change the photo and leave Back alone', async ({ page }) => {
  // No piece has more photos yet, so the page gets its own photo twice more.
  const [p] = onSale();
  test.skip(!!p.images?.length, 'the piece has photos of its own');
  await page.goto('/about/');
  await page.route(`**${path(p)}`, async (route) => {
    const answer = await route.fetch();
    const html = (await answer.text()).replace(/(<li id=")p1("[\s\S]*?<\/li>)(\s*<\/ul>)/, (_, a, b, end) =>
      `${a}p1${b}${a}p2${b}${a}p3${b}${end}<ul class="thumbs"><li><a href="#p2">Photo 2</a></li><li><a href="#p3">Photo 3</a></li></ul>`);
    await route.fulfill({ response: answer, body: html });
  });
  await page.goto(path(p));
  const at = () => page.locator('.strip').evaluate((s) => Math.round(s.scrollLeft / s.clientWidth));
  await page.locator('.thumbs a').nth(1).click();
  await expect.poll(at).toBe(2);
  await page.locator('.thumbs a').nth(0).click();
  await expect.poll(at).toBe(1);
  await page.goBack();
  await expect(page).toHaveURL(/\/about\/$/);
});
