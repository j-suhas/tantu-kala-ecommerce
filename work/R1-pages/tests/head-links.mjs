// Head tags, share previews, JSON-LD, links, menu/footer consistency, hidden items. Run: node work/R1-pages/tests/head-links.mjs
import { chromium } from '@playwright/test';
const BASE = 'http://127.0.0.1:4381';
const sitemap = await (await fetch(BASE + '/sitemap-0.xml')).text();
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const pages = [...new Set([...locs, '/no-such-page/'])];
console.log('sitemap urls', locs.length);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const titles = new Map(), descs = new Map();
const allLinks = new Map();
const chrome = new Map();
const res = [];
for (const u of pages) {
  const r = await page.goto(BASE + u, { waitUntil: 'load' });
  const d = await page.evaluate(() => {
    const m = (sel, attr = 'content') => { const e = document.querySelector(sel); return e ? e.getAttribute(attr) : null; };
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { return JSON.parse(s.textContent); } catch { return 'INVALID'; } });
    return {
      title: document.title, desc: m('meta[name=description]'), canon: m('link[rel=canonical]', 'href'), robots: m('meta[name=robots]'),
      og: ['og:title', 'og:description', 'og:image', 'og:url', 'og:type', 'og:site_name'].map((k) => [k, m(`meta[property="${k}"]`)]),
      tw: ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'].map((k) => [k, m(`meta[name="${k}"]`)]),
      ld, h1: document.querySelector('h1')?.textContent.trim(),
      crumbs: [...document.querySelectorAll('nav[aria-label*=readcrumb] li, .crumbs li')].map((l) => l.textContent.trim()),
      links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
      header: document.querySelector('header')?.innerHTML.replace(/\s+/g, ' ').replace(/aria-current="page"/g, '').length,
      menu: [...document.querySelectorAll('header a')].map((a) => a.textContent.trim() + '>' + a.getAttribute('href')).join(','),
      footer: [...document.querySelectorAll('footer a')].map((a) => a.textContent.trim() + '>' + a.getAttribute('href')).join(','),
      lang: document.documentElement.lang,
    };
  });
  res.push({ u, status: r.status(), ...d });
  titles.set(d.title, [...(titles.get(d.title) || []), u]);
  descs.set(d.desc, [...(descs.get(d.desc) || []), u]);
  for (const l of d.links) allLinks.set(l, (allLinks.get(l) || new Set()).add(u));
  chrome.set(d.menu + ' || ' + d.footer, [...(chrome.get(d.menu + ' || ' + d.footer) || []), u]);
}
console.log('\n--- duplicate titles'); for (const [t, us] of titles) if (us.length > 1) console.log(JSON.stringify(t), us.join(' '));
console.log('--- duplicate descriptions'); for (const [t, us] of descs) if (us.length > 1) console.log(JSON.stringify(t), us.join(' '));
console.log('--- header/footer variants:', chrome.size); for (const [k, us] of chrome) console.log(us.length, 'pages;', us.slice(0, 3).join(' '), '\n   ', k.slice(0, 420));
// key page types
const show = ['/', '/shop/', '/shop/jewellery/', '/occasions/diwali/', '/products/crescent-evil-eye-rakhi-navy/', '/products/pastel-flower-rakhi-blue/', '/about/', '/contact/', '/no-such-page/'];
for (const r of res.filter((x) => show.includes(x.u))) {
  console.log('\n##', r.u, r.status, 'lang', r.lang);
  console.log(' title:', r.title, '\n desc:', r.desc, '\n canon:', r.canon, '| robots:', r.robots);
  console.log(' og:', JSON.stringify(r.og));
  console.log(' tw:', JSON.stringify(r.tw));
  console.log(' crumbs:', JSON.stringify(r.crumbs), 'h1:', r.h1);
  console.log(' ld:', JSON.stringify(r.ld).slice(0, 900));
}
// og:image resolves
const imgs = new Set(); for (const r of res) for (const [k, v] of r.og) if (k === 'og:image' && v) imgs.add(v);
for (const v of imgs) { const p = new URL(v, BASE).pathname; const rr = await fetch(BASE + p, { method: 'HEAD' }); if (rr.status !== 200) console.log('OG IMAGE FAIL', v, rr.status); }
console.log('\nog:image distinct', imgs.size, [...imgs].slice(0, 4));
// all internal links
const bad = [];
for (const [l, from] of allLinks) {
  if (!l || l.startsWith('#') || /^(mailto:|tel:|https?:|javascript:)/.test(l)) continue;
  const p = l.split('#')[0] || '/';
  const rr = await fetch(new URL(p, BASE + '/').href, { redirect: 'manual' });
  if (rr.status >= 300) bad.push(`${l} -> ${rr.status} from ${[...from].slice(0, 3).join(',')}`);
}
console.log('--- internal links failing', bad.length); bad.forEach((b) => console.log(b));
// links to hidden types / empty types in menu or footer
const menus = new Set(res.map((r) => r.menu + r.footer)); console.log('distinct menu+footer', menus.size);
const hid = [...allLinks.keys()].filter((l) => /home-decor|car-decor|office-decor|decor/.test(l)); console.log('links containing decor:', JSON.stringify(hid));
const tiles = res.find((r) => r.u === '/').links.filter((l) => /shop|occasion/.test(l)); console.log('home shop links:', JSON.stringify([...new Set(tiles)]));
await browser.close();
