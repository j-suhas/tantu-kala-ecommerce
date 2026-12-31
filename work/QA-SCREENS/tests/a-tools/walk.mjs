// Random walk over the filters, Back, Forward, reload and product pages, compared after each step with a model of the
// catalogue as the e2e helper gives it. Reads only.
import { ctx, ready, ROOT, watch } from './lib.mjs';
import { pathToFileURL } from 'node:url';
import { catalogue } from './cat.mjs'; const LISTED = await catalogue();
const LAB = { rakhis: 'Rakhis', jewellery: 'Jewellery', 'gifts-combos': 'Gifts & combos', 'raksha-bandhan': 'Raksha Bandhan', 'ganesh-chaturthi': 'Ganesh Chaturthi', navratri: 'Navratri', diwali: 'Diwali', 'home-decor': 'Home decor', 'car-decor': 'Car decor', 'office-decor': 'Office decor' };
const [, , scr = 'p360', seed = '1', steps = '60'] = process.argv;
let r = +seed * 7919;
const rnd = (n) => { r = (r * 1103515245 + 12345) % 2147483648; return Math.floor(r / 65536) % n; };
const { br, c } = await ctx(scr);
const p = await c.newPage();
p.setDefaultTimeout(6000);
const bag = []; watch(p, bag);
const log = []; let bad = 0;

async function check(what) {
  await p.waitForTimeout(250); await ready(p); await p.waitForTimeout(150);
  const u = new URL(p.url()); let t = [], o = []; const sort = u.searchParams.get('sort') || 'featured';
  const m = u.pathname.match(/^\/(shop|occasions)\/(?:([a-z-]+)\/)?$/);
  if (!m) { log.push(what + ' -> ' + u.pathname); return; }
  if (m[2]) (m[1] === 'shop' ? t : o).push(m[2]);
  else { t = (u.searchParams.get('type') || '').split(',').filter(Boolean); o = (u.searchParams.get('occasion') || '').split(',').filter(Boolean); }
  const has = (x, k) => (x.tags || []).includes(k);
  const exp = LISTED.filter((x) => (!t.length || t.some((q) => has(x, 'type:' + q))) && (!o.length || has(x, 'occasion:any') || o.some((q) => has(x, 'occasion:' + q))));
  const s = await p.evaluate(() => ({
    cards: [...document.querySelectorAll('[data-shop-grid] [data-slug]')].filter((e) => e.offsetParent).map((e) => [e.dataset.slug, +e.dataset.payable, e.dataset.status]),
    live: document.querySelector('[data-testid=live]')?.innerText, h1: document.querySelector('main h1').textContent,
    empty: document.querySelector('[data-testid=empty-state]')?.innerText, tog: document.querySelector('[data-testid=filter-toggle]')?.textContent,
    sort: document.querySelector('[data-testid=sort]')?.value,
    on: [...document.querySelectorAll('.sh-chip[aria-current=true]')].map((e) => e.dataset.testid.replace(/chip-(type|occasion)-/, '')),
  }));
  const err = []; const all = [...t, ...o];
  if (s.cards.map((x) => x[0]).sort().join() !== exp.map((x) => x.slug).sort().join()) err.push(`cards ${s.cards.length} expected ${exp.length}`);
  if (s.live && !s.live.includes(`${exp.length} piece`)) err.push('live: ' + s.live);
  if (!!s.empty !== (exp.length === 0)) err.push('empty ' + s.empty);
  if (s.sort && s.sort !== sort) err.push(`sort box ${s.sort} address ${sort}`);
  if (s.tog && s.on.sort().join() !== [...all].sort().join()) err.push('chips ' + s.on + ' vs ' + all);
  const sale = s.cards.filter((x) => x[2] !== 'sold-out').map((x) => x[1]);
  if (sort === 'price-asc' && sale.some((v, i) => i && v < sale[i - 1])) err.push('order asc');
  if (sort === 'price-desc' && sale.some((v, i) => i && v > sale[i - 1])) err.push('order desc');
  const h = s.h1.replace('Pieces for ', '');
  if (h !== 'Shop' && !all.some((k) => LAB[k] === h)) err.push('heading ' + s.h1);
  if (s.live && (s.live.split(': ')[1] || '').split(', ').sort().join() !== all.map((k) => LAB[k]).sort().join()) err.push('label ' + s.live);
  log.push(what + ' -> ' + u.pathname + u.search + (err.length ? '  *** ' + err.join('; ') : ''));
  if (err.length) { bad++; console.log(log.slice(-6).join('\n')); console.log('---'); }
}

await p.goto('/shop/'); await check('open');
for (let i = 0; i < +steps; i++) {
  const k = rnd(12); let w = '';
  try {
    const onShop = /^\/(shop|occasions)\//.test(new URL(p.url()).pathname);
    if (!onShop) {
      if (k < 7) { w = 'back'; await p.goBack(); } else { w = 'to shop'; await p.goto('/shop/'); }
    } else {
      const tog = p.getByTestId('filter-toggle');
      if (await tog.count() && !(await p.locator('.sh-filters').evaluate((d) => d.open))) await tog.click();
      if (k < 5) {
        const ch = p.locator('.sh-chip'); const n = await ch.count();
        if (n) { const e = ch.nth(rnd(n)); w = 'chip ' + (await e.innerText()).replace(/\s+/g, ' '); await e.click(); }
        else { w = 'see all'; await p.locator('.sh-empty .sh-btn').first().click(); }
      } else if (k === 5) { if (await p.getByTestId('sort').count()) { w = 'sort'; await p.getByTestId('sort').selectOption({ index: rnd(3) }); } }
      else if (k < 8) { w = 'back'; await p.goBack(); }
      else if (k === 8) { w = 'forward'; await p.goForward(); }
      else if (k === 9) { w = 'reload'; await p.reload(); }
      else if (k === 10) { w = 'clear'; if (await p.getByTestId('clear-all').count()) await p.getByTestId('clear-all').click(); }
      else { w = 'product'; const cd = p.locator('[data-shop-grid] [data-slug]:not([hidden]) a'); const n = await cd.count(); if (n) await cd.nth(rnd(n)).click(); }
    }
  } catch (e) { w += ' ERR ' + String(e).slice(0, 120).replace(/\n/g, ' '); }
  if (p.url() === 'about:blank') { await p.goto('/shop/rakhis/'); w += ' (left; opened again)'; }
  await check(w);
}
console.log(scr, 'seed', seed, 'steps', steps, 'bad', bad, JSON.stringify(bag.slice(0, 5)), log.filter((l) => /ERR/.test(l)).slice(0, 3), 'shop checks', log.filter((l) => /-> \/(shop|occ)/.test(l)).length);
await br.close();
