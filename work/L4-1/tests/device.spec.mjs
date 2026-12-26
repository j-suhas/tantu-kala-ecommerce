// L4-1 part A, device findings (work/L4-1/tests/device.md). Every test here failed on commit 9527551.
// npx playwright test -c work/L4-1/tests/playwright.config.mjs device
import { test, expect } from '@playwright/test';
import { URL, fill, id, pick, picked, picture, pretend } from '../e2e-proposed/help.mjs';

const open = async (page, context, plan) => {
  await pretend(context, plan);
  await page.goto(URL);
  await id(page, 'request-form').waitFor();
};

test('D1 text at 130%: the heading "Request sent" is not under the sticky header', async ({ page, context }) => {
  await open(page, context);
  await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
  await fill(page);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.querySelector('#rq-title').getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom), { timeout: 4000 })
    .toBeGreaterThanOrEqual(-0.5);
});

test('D2 the three needed fields are told as needed', async ({ page, context }) => {
  await open(page, context);
  for (const field of ['description', 'name', 'phone']) await expect(id(page, `field-${field}`)).toHaveAttribute('aria-required', 'true', { timeout: 2000 });
});

test('D3 the photo status region is in the accessibility tree before it has words', async ({ page, context }) => {
  await open(page, context);
  expect(await id(page, 'photo-status').evaluate((e) => getComputedStyle(e).display)).not.toBe('none');
});

test('D4 the screen after sending says this is not yet an order', async ({ page, context }) => {
  await open(page, context);
  await fill(page);
  await pick(page, await picture('a.jpg'));
  await picked(page, 1);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toContainText(/not (yet )?an order/i, { timeout: 8000 });
});

test('D5 Enter on the last field (email) does not jump to the Terms link', async ({ page, context }) => {
  await open(page, context);
  await id(page, 'field-email').focus();
  await page.keyboard.press('Enter');
  // With no field left the focus is on <body>, and its text holds the words of every link.
  expect(await page.evaluate(() => document.activeElement.closest('a')?.textContent ?? '')).not.toContain('Read the Terms');
});
