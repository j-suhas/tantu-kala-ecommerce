// Probe: which element makes the page 352 px wide at 320 px and 200% text? Not a gate test; prints PROBE lines.
// Method: hide each child in turn and descend into the one whose removal lowers scrollWidth.
import { test } from '@playwright/test';

const PAGES = ['/', '/contact/', '/cart/'];

test('probe 200% at 412', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'crescent-evil-eye-rakhi-navy', name: 'Crescent Evil Eye Rakhi', price: 162, qty: 4 }]));
  });
  for (const url of PAGES) {
    await page.goto(url);
    await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const de = document.documentElement;
      const tag = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 4).join('.') : '');
      const trail = [];
      let node = document.body;
      const start = de.scrollWidth;
      for (let depth = 0; depth < 10; depth++) {
        let found = null;
        for (const child of node.children) {
          const old = child.style.display;
          child.style.display = 'none';
          const w = de.scrollWidth;
          child.style.display = old;
          if (w < start) { found = [child, w]; break; }
        }
        if (!found) { trail.push('stop at ' + tag(node) + ' (no single child removal lowers the width)'); break; }
        trail.push(tag(found[0]) + ' -> sw ' + found[1]);
        node = found[0];
      }
      const rect = node.getBoundingClientRect();
      const rg = document.createRange();
      rg.selectNodeContents(node);
      const tr = rg.getBoundingClientRect();
      return { start, trail, text: node.textContent.trim().slice(0, 60), textRect: [Math.round(tr.left), Math.round(tr.right)], href: node.getAttribute('href'), pathHtml: node.outerHTML.slice(0, 200), parentHtml: node.parentElement.outerHTML.slice(0, 300), lastRect: [Math.round(rect.left), Math.round(rect.right)], lastStyle: { pos: getComputedStyle(node).position, overflow: getComputedStyle(node).overflowX, w: getComputedStyle(node).width } };
    });
    console.log('PROBE ' + url + ' ' + JSON.stringify(r));
  }
});
