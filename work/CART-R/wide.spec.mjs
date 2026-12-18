import { test } from '@playwright/test';
for (const url of ['/cart/', '/contact/']) {
  test(`wide ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    const r = await page.evaluate(() => {
      const cw = document.documentElement.clientWidth, out = [];
      for (const el of document.querySelectorAll('body *')) {
        const b = el.getBoundingClientRect();
        if (b.right > cw + 1 && b.width > 0) out.push(el.tagName + '.' + String(el.className).slice(0, 30) + ' right=' + Math.round(b.right));
      }
      return { sw: document.documentElement.scrollWidth, out: out.slice(0, 8) };
    });
    console.log('WIDE ' + url + ' ' + JSON.stringify(r));
  });
}
