// Facts: cards and product pages against src/data/products.json. Run: node work/R1-pages/tests/facts.mjs
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const BASE = 'http://127.0.0.1:4381';
const raw = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const list = Array.isArray(raw) ? raw : raw.products;
const by = Object.fromEntries(list.map((p) => [p.slug, p]));
const payable = (p) => (p.discountPercent > 0 ? Math.ceil(p.price * (1 - p.discountPercent / 100)) : p.price);
const num = (s) => Number((s || '').replace(/[^\d]/g, ''));
const norm = (s) => s.replace(/\s+[-–—]\s+/g, ', ').replace(/\s+/g, ' ').trim();
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
const problems = [];
const bad = (m) => { problems.push(m); console.log('PROBLEM', m); };

async function cardsOn(url, sel) {
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  return page.$$eval(sel, (els) => els.map((e) => ({
    href: (e.querySelector('a') || e).getAttribute('href'),
    text: e.innerText.replace(/\s+/g, ' ').trim(),
    name: (e.querySelector('.sh-name, h3') || {}).textContent,
    now: (e.querySelector('.sh-price, .now, [class*=price]') || {}).textContent,
    was: (e.querySelector('s, .was') || {}).textContent,
    img: (e.querySelector('img') || {}).getAttribute && e.querySelector('img') ? e.querySelector('img').getAttribute('src') : null,
    alt: e.querySelector('img') ? e.querySelector('img').getAttribute('alt') : null,
    hidden: e.hidden,
  })));
}

// shop
for (const url of ['/shop/', '/shop/rakhis/', '/shop/jewellery/', '/shop/gifts-combos/', '/occasions/raksha-bandhan/', '/occasions/diwali/']) {
  const cards = await cardsOn(url, '[data-testid=product-card]');
  console.log(url, 'cards', cards.length);
  for (const c of cards) {
    const slug = (c.href || '').split('/').filter(Boolean).pop();
    const p = by[slug];
    if (!p) { bad(`${url}: card link ${c.href} has no product`); continue; }
    if (norm(p.name) !== norm(c.name)) bad(`${url}: name "${c.name}" vs catalog "${p.name}"`);
    if (p.status === 'sold_out') { if (/₹/.test(c.text)) bad(`${url}: sold-out card shows a price: ${c.text}`); if (!/Sold out/.test(c.text)) bad(`${url}: sold-out card text ${c.text}`); }
    else {
      const m = c.text.match(/₹\s?(\d[\d,]*)/g) || [];
      if (num(m[0]) !== payable(p)) bad(`${url}: ${slug} shows ${m[0]} but payable is ${payable(p)}`);
      if (payable(p) < p.price && num(m[1]) !== p.price) bad(`${url}: ${slug} list price ${m[1]} vs ${p.price}`);
      if (payable(p) === p.price && m.length > 1) bad(`${url}: ${slug} strike shown but no discount`);
    }
    if (!c.img.includes(p.image.replace(/\.\w+$/, ''))) bad(`${url}: image ${c.img} vs catalog ${p.image}`);
    if (!c.alt) bad(`${url}: empty alt on ${slug}`);
  }
  if (url === '/shop/') {
    const order = cards.map((c) => c.href.split('/').filter(Boolean).pop());
    console.log(' order same as catalog:', JSON.stringify(order) === JSON.stringify(list.map((p) => p.slug)), '; alt sample:', cards.slice(0, 3).map((c) => c.alt).join(' | '));
  }
}
// home
const home = await cardsOn('/', '.pcard');
console.log('home product cards', home.length);
for (const c of home) {
  const slug = c.href.split('/').filter(Boolean).pop();
  const p = by[slug];
  if (!p) { bad('home card without product ' + c.href); continue; }
  const m = c.text.match(/₹\s?(\d[\d,]*)/g) || [];
  console.log(' home:', slug, c.name.trim() === p.name.trim() ? 'name ok' : `NAME ${c.name} vs ${p.name}`, m.join(' '), 'payable', payable(p), 'alt:', JSON.stringify(c.alt));
  if (num(m[0]) !== payable(p)) bad(`home: ${slug} price ${m[0]} vs ${payable(p)}`);
}
// product pages: all 26
for (const p of list) {
  await page.goto(BASE + '/products/' + p.slug + '/', { waitUntil: 'load' });
  const d = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent.trim(),
    text: document.querySelector('main')?.innerText.replace(/\s+/g, ' '),
    imgs: [...document.querySelectorAll('main img')].map((i) => i.getAttribute('src') + '|' + i.getAttribute('alt')).slice(0, 3),
    add: !!document.querySelector('main .add-to-cart, main [data-testid=add-to-cart], main button.add'),
    notify: /Tell me when it is back/.test(document.body.innerText),
  }));
  if (d.h1 !== p.name.trim()) bad(`product ${p.slug}: h1 "${d.h1}" vs "${p.name}"`);
  if (p.status === 'sold_out') {
    if (/₹\d/.test(d.text.split('You may also like')[0])) bad(`${p.slug}: sold out but shows a price`);
    if (d.add) bad(`${p.slug}: sold out has Add button`);
    if (!d.notify) bad(`${p.slug}: no notify`);
  } else {
    if (!d.text.includes('₹' + payable(p))) bad(`product ${p.slug}: payable ₹${payable(p)} not on page`);
    if (payable(p) < p.price && !d.text.includes('₹' + p.price)) bad(`product ${p.slug}: list price missing`);
    if (!d.add) bad(`${p.slug}: no Add`);
    if (!p.shortDescription || !d.text.includes(p.shortDescription.trim().slice(0, 30))) bad(`${p.slug}: short desc missing`);
  }
  if (!d.imgs.some((s) => s.includes(p.image.replace(/\.\w+$/, '')))) bad(`${p.slug}: main image not catalog image: ${d.imgs.join(' ; ')}`);
  if (d.imgs.some((s) => s.endsWith('|') || s.endsWith('|null'))) bad(`${p.slug}: image with empty alt on product page: ${d.imgs.join(' ; ')}`);
}
console.log('\nproblems', problems.length);
await browser.close();
