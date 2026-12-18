// Device tester: JS off and JS on behaviour of the shop filter. Usage: node behave.mjs <baseURL>
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const log = (...a) => console.log(...a);
const mk = (js) => b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, javaScriptEnabled: js });

// ---------- A. JavaScript OFF
{
  const ctx = await mk(false);
  const page = await ctx.newPage();
  log('=== JS OFF');
  for (const [p, n] of [['/shop/', 26], ['/shop/rakhis/', 26], ['/shop/jewellery/', 6], ['/shop/gifts-combos/', 3], ['/occasions/raksha-bandhan/', 26], ['/occasions/diwali/', 0]]) {
    await page.goto(base + p);
    const cards = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
    const sortVisible = await page.locator('#fb-sort').isVisible();
    await page.locator('summary[data-testid=filter-toggle]').click();
    const chips = await page.locator('.sh-chip').evaluateAll((as) => as.map((a) => `${a.textContent.trim()}->${a.getAttribute('href')}${a.getAttribute('aria-disabled') ? '(off)' : ''}${a.classList.contains('on') || a.getAttribute('aria-current') ? '(sel)' : ''}`));
    const live = await page.getByTestId('live').innerText().catch(() => '(none)');
    const h1 = await page.locator('main h1').allInnerTexts();
    log(`${p} cards=${cards} want=${n} sortVisible=${sortVisible} live="${live}" h1=${JSON.stringify(h1)}`);
    log('   chips:', chips.join(' | '));
  }
  // follow a chip with JS off
  await page.goto(base + '/shop/');
  await page.locator('summary[data-testid=filter-toggle]').click();
  await page.getByTestId('chip-type-jewellery').click();
  log('JS-off click Jewellery chip ->', page.url(), 'cards=', await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count());
  // dimmed chip with JS off
  await page.goto(base + '/shop/');
  await page.locator('summary[data-testid=filter-toggle]').click();
  await page.getByTestId('chip-occasion-diwali').click({ force: true });
  log('JS-off click dimmed Diwali chip -> url', page.url(), 'why visible=', await page.locator('#fb-why').isVisible());
  await ctx.close();
}

// ---------- B. JavaScript ON
{
  const ctx = await mk(true);
  const page = await ctx.newPage();
  log('=== JS ON');
  await page.goto(base + '/shop/');
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
  const state = async (tag) => {
    const cards = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
    const live = await page.getByTestId('live').innerText();
    const open = await page.locator('details.sh-filters').evaluate((d) => d.open);
    const active = await page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()} "${(a.textContent || '').trim().slice(0, 25)}"` : 'none'; });
    const sel = await page.locator('.sh-chip.on, .sh-chip[aria-pressed=true], .sh-chip[aria-current]').evaluateAll((as) => as.map((a) => a.textContent.trim()));
    log(`${tag}: url=${page.url().replace(base, '')} cards=${cards} live="${live}" open=${open} focus=${active} selected=${JSON.stringify(sel)}`);
  };
  await page.locator('summary[data-testid=filter-toggle]').click();
  await state('start');
  await page.getByTestId('chip-type-jewellery').click();
  await state('click Jewellery');
  await page.getByTestId('chip-type-gifts-combos').click();
  await state('+ Gifts&combos');
  await page.getByTestId('chip-occasion-raksha-bandhan').click();
  await state('+ Raksha');
  await page.getByTestId('chip-type-jewellery').click();
  await state('toggle Jewellery off');
  await page.getByTestId('chip-type-gifts-combos').click();
  await state('toggle Gifts off');
  await page.getByTestId('chip-occasion-raksha-bandhan').click();
  await state('toggle Raksha off');
  await page.goBack(); await state('Back 1');
  await page.goBack(); await state('Back 2');
  await page.goBack(); await state('Back 3');
  await page.goForward(); await state('Forward 1');
  // sort
  await page.goto(base + '/shop/');
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
  await page.locator('summary[data-testid=filter-toggle]').click();
  for (const v of ['price-asc', 'price-desc', 'featured']) {
    await page.getByTestId('sort').selectOption(v);
    const order = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').evaluateAll((els) => els.map((e) => `${e.dataset.status === 'available' ? '' : 'SOLD:'}${e.dataset.payable || 'null'}`));
    log(`sort ${v}: url=${page.url().replace(base, '')} first6=${order.slice(0, 6).join(',')} last3=${order.slice(-3).join(',')}`);
  }
  await page.getByTestId('sort').selectOption('price-asc');
  await page.getByTestId('chip-type-jewellery').click();
  await state('sort asc + Jewellery');
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
  await state('after reload');
  log('sort value after reload:', await page.getByTestId('sort').inputValue());
  // empty / impossible combos
  for (const q of ['/shop/?type=jewellery&occasion=diwali', '/shop/?type=nonsense', '/shop/?type=jewellery,rakhis&sort=bogus&utm_source=x', '/shop/?occasion=diwali', '/shop/jewellery/?occasion=navratri']) {
    await page.goto(base + q);
    await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
    const cards = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
    const live = await page.getByTestId('live').innerText();
    const empty = await page.locator('main').innerText();
    const em = empty.split('\n').filter((l) => /no pieces|nothing|clear|ignored|didn.t|Clear|empty/i.test(l)).slice(0, 4);
    log(`${q} -> cards=${cards} live="${live}" emptyLines=${JSON.stringify(em)}`);
  }
  // a11y snapshot of the filter bar
  await page.goto(base + '/shop/');
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
  await page.locator('summary[data-testid=filter-toggle]').click();
  log('--- a11y tree (filter bar)');
  log(await page.getByTestId('filter-bar').ariaSnapshot());
  await ctx.close();
}
await b.close();
