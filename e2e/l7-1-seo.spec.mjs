// L7-1: first-touch capture (tk_entry) and canonicals.
import { expect, test } from '@playwright/test';

const entry = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('tk_entry') || 'null'));
/** The page script is a module; wait for it rather than reading too early. */
const captured = async (page) => {
  await expect.poll(() => entry(page)).not.toBeNull();
  return entry(page);
};
const UTM = 'utm_source=instagram&utm_medium=social&utm_campaign=diwali&utm_content=reel-1&igsh=abc&fbclid=xyz';

test('a link with UTM values stores them once, and the canonical has no query', async ({ page }) => {
  await page.goto(`/shop/?${UTM}`);
  expect(await captured(page)).toEqual({
    ref: '',
    utm: 'instagram/social/diwali',
    landing: '/shop/',
    source: 'instagram',
    medium: 'social',
    campaign: 'diwali',
    content: 'reel-1',
  });
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).not.toContain('?');
});

test('a second visit does not overwrite the first', async ({ page }) => {
  await page.goto(`/shop/?${UTM}`);
  const first = await captured(page);
  await page.goto('/about/?utm_source=facebook&utm_campaign=other', { waitUntil: 'load' });
  expect(await entry(page)).toEqual(first);
});

test('hostile values are cleaned and cut to 80 characters', async ({ page }) => {
  const bad = new URLSearchParams({
    utm_source: '=HYPERLINK("http://x.example","a")',
    utm_medium: '<script>alert(1)</script>',
    utm_campaign: 'a'.repeat(300),
    utm_content: '-+1\n@cmd|calc ok_-./',
  });
  await page.goto(`/?${bad}`);
  const got = await captured(page);
  for (const value of Object.values(got)) {
    expect(value).toMatch(/^[A-Za-z0-9 ._/-]*$/);
    expect(value.length).toBeLessThanOrEqual(80);
  }
  expect(got.source).toBe('HYPERLINKhttp//x.examplea');
  expect(got.campaign).toBe('a'.repeat(80));
  expect(got.content).toBe('1cmdcalc ok_-./');
});

test('a visit with no UTM still stores the referrer host and landing path', async ({ page }) => {
  await page.goto('/about/', { referer: 'http://l.instagram.example/some/path?private=1' });
  expect(await captured(page)).toEqual({
    ref: 'l.instagram.example',
    utm: '',
    landing: '/about/',
    source: '',
    medium: '',
    campaign: '',
    content: '',
  });
});

test('blocked storage does not break the page', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  // Until its scripts are there: leaving the page earlier cuts them off, and WebKit calls that an error.
  await page.goto(`/shop/?${UTM}`, { waitUntil: 'networkidle' });
  // Opened by address, not by a click: Astro prefetches a hovered link with fetch() in WebKit, and leaving the
  // page cuts that off with "Load failed", which has nothing to do with storage.
  const href = await page.locator('a[href^="/products/"]').first().getAttribute('href');
  await page.goto(href);
  await expect(page.locator('#main h1')).toBeVisible();
  expect(errors).toEqual([]);
});
