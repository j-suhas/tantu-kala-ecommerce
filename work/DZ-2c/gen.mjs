// Builds the four DZ-2c mockups (shop listing, about, contact, 404) from one shared shell so they stay one family.
// Run from the worktree root: node work/DZ-2c/gen.mjs
// Output is plain, self-contained HTML in docs/design/mockups/. Real products and photos come from src/data/products.json.
import fs from 'node:fs';
import path from 'node:path';

const products = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const list = Array.isArray(products) ? products : products.products;
const IMG = '../../../public/images/products/';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const clean = (n) => n.replace(/\s+[—-]\s+/g, ', ').trim();
const owner = (t) => `<span class="owner">[OWNER: ${t}]</span>`;

// ---------- shared CSS (tokens from docs/truth/DESIGN.md; header and breadcrumb fixed in DZ-2c) ----------
const CSS = `
:root {
  --umber: #4D3126; --terracotta: #B5603A; --mustard: #C99A44; --ivory: #FAF3E7; --sand: #EDE1CC;
  --charcoal: #33241E; --sage: #6B7A5E; --muted: #6F6053; --text-terracotta: #9A4D2C; --text-sage: #56634A;
  --focus-width: 3px; --focus-offset: 2px; --focus-color: var(--umber);
  --radius: 8px; --radius-pill: 999px;
  --s1: 4px; --s2: 8px; --s3: 12px; --s4: 16px; --s5: 24px; --s6: 32px; --s7: 48px; --s8: 64px;
  --tap: 44px;
  --font-display: "Fraunces", Georgia, "Times New Roman", serif;
  --font-body: "Karla", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
body { margin: 0; background: var(--ivory); color: var(--charcoal); font-family: var(--font-body); font-size: 16px; line-height: 1.6; overflow-wrap: anywhere; padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right); padding-bottom: env(safe-area-inset-bottom); }
h1, h2, h3 { margin: 0; font-weight: 600; }
h1, h2 { font-family: var(--font-display); color: var(--umber); }
h1 { font-size: 32px; line-height: 1.15; }
h2 { font-size: 26px; line-height: 1.2; }
h3 { font-family: var(--font-body); font-size: 18px; line-height: 1.3; color: var(--umber); }
p { margin: 0; }
a { color: var(--text-terracotta); }
img { display: block; max-width: 100%; }
a:focus-visible, button:focus-visible, summary:focus-visible, input:focus-visible, select:focus-visible { outline: var(--focus-width) solid var(--focus-color); outline-offset: var(--focus-offset); }
.wrap { width: 100%; max-width: 1120px; margin: 0 auto; padding: 0 var(--s4); }
.owner { display: inline; padding: 0 var(--s1); background: var(--sand); border: 1.5px dashed var(--muted); border-radius: var(--radius); color: var(--charcoal); font-size: 14px; font-weight: 600; }

/* buttons */
.btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--s2); min-height: 48px; min-width: var(--tap); padding: 0 var(--s5); font: 600 16px/1.2 var(--font-body); border: 2px solid var(--umber); border-radius: var(--radius); background: var(--umber); color: var(--ivory); text-decoration: none; text-align: center; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.btn.full { display: flex; width: 100%; }
.btn--secondary { background: var(--ivory); color: var(--umber); }
.btn:active { background: var(--charcoal); border-color: var(--charcoal); color: var(--ivory); }
.btn--secondary:active { background: var(--sand); border-color: var(--umber); color: var(--umber); }
.btn[disabled], .btn[aria-disabled="true"] { background: var(--sand); border: 2px dashed var(--muted); color: var(--muted); cursor: not-allowed; }
.link-btn { display: inline-flex; align-items: center; min-height: var(--tap); min-width: var(--tap); padding: 0 var(--s2); font: 600 16px/1.2 var(--font-body); color: var(--text-terracotta); text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1.5px; }
.link-btn:active { color: var(--umber); background: var(--sand); border-radius: var(--radius); }

/* header (D-91). DZ-2c: it WRAPS, nothing is clipped. At doubled text the buttons drop to a second row. */
.site-header { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s1) var(--s2); min-height: var(--s8); padding: var(--s2) var(--s3); background: var(--ivory); border-bottom: 1px solid var(--sand); }
.logo { flex: 0 1 auto; display: inline-flex; align-items: center; min-height: var(--tap); padding-right: var(--s2); font: 600 26px/1.1 var(--font-display); color: var(--umber); text-decoration: none; }
.hdr-actions { display: flex; align-items: center; gap: var(--s2); }
.hdr-btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--s2); min-height: var(--tap); min-width: var(--tap); padding: 0 var(--s3); font: 600 16px/1 var(--font-body); color: var(--umber); text-decoration: none; border: 1.5px solid var(--umber); border-radius: var(--radius); background: var(--ivory); list-style: none; -webkit-tap-highlight-color: transparent; white-space: nowrap; overflow-wrap: normal; }
.hdr-cart { position: relative; padding: 0; width: var(--tap); }
.hdr-btn:active { background: var(--sand); }
details.menu > summary::-webkit-details-marker { display: none; }
details.menu .t-open { display: none; }
details.menu[open] .t-open { display: inline; }
details.menu[open] .t-closed { display: none; }
.menu-panel { position: absolute; left: 0; right: 0; top: 100%; z-index: 2; background: var(--ivory); border: 1px solid var(--muted); border-top: 0; border-radius: 0 0 var(--radius) var(--radius); padding: var(--s3); display: grid; gap: var(--s2); }
.menu-panel a { display: flex; align-items: center; min-height: 48px; padding: 0 var(--s3); color: var(--charcoal); font-size: 16px; font-weight: 500; text-decoration: none; background: var(--sand); border-radius: var(--radius); }
.menu-panel a[aria-current="page"] { color: var(--text-terracotta); font-weight: 700; }

/* breadcrumb. DZ-2c: the slash is glued to the end of the item before it, so it never stands alone. */
.crumbs ol { display: flex; flex-wrap: wrap; align-items: center; margin: 0; padding: 0; list-style: none; }
.crumbs li { display: inline-flex; align-items: center; flex: 0 0 auto; }
.crumbs li:last-child { flex: 1 1 auto; min-width: 0; }
.crumbs li:not(:last-child)::after { content: "/"; color: var(--muted); padding: 0 var(--s1); }
.crumbs a, .crumbs [aria-current] { display: inline-flex; align-items: center; min-height: var(--tap); min-width: var(--tap); padding: 0 var(--s2); font-size: 14px; }
.crumbs a { color: var(--text-terracotta); text-underline-offset: 3px; }
.crumbs [aria-current] { color: var(--charcoal); font-weight: 600; }

/* product card (sheet) */
.card { display: block; background: var(--sand); border-radius: var(--radius); color: var(--charcoal); text-decoration: none; overflow: hidden; -webkit-tap-highlight-color: transparent; height: 100%; }
.card img { width: 100%; height: auto; aspect-ratio: 1 / 1; object-fit: cover; }
.card .body { padding: var(--s3); display: grid; gap: var(--s1); }
.card .name { font: 600 16px/1.35 var(--font-body); color: var(--umber); }
.card .price { font: 700 18px/1.3 var(--font-display); color: var(--text-terracotta); }
.card .avail { display: inline-flex; align-items: center; gap: var(--s2); font-size: 14px; font-weight: 600; color: var(--text-sage); }
.card .avail::before { content: ""; width: var(--s2); height: var(--s2); border-radius: 50%; background: var(--text-sage); }
.card.out .avail { color: var(--charcoal); }
.card.out .avail::before { background: transparent; border: 2px solid var(--charcoal); }
.card:active { background: var(--ivory); outline: 2px solid var(--umber); outline-offset: -2px; }
.ph { position: relative; width: 100%; background: var(--sand); border: 1.5px dashed var(--muted); border-radius: var(--radius); display: grid; place-items: center; align-content: center; text-align: center; padding: var(--s3); color: var(--charcoal); font-size: 14px; font-weight: 600; line-height: 1.4; }
.grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); }

/* footer (sheet): sand, mustard rule. DZ-2c: "Say hello" is a full-width group in the same grid, not a second grid. */
.site-footer { background: var(--sand); padding: var(--s5) var(--s4) var(--s4); border-top: 3px solid var(--mustard); }
.site-footer .groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--s4); }
.site-footer .wide { grid-column: 1 / -1; }
.site-footer h3 { font-size: 14px; font-weight: 700; color: var(--umber); margin-bottom: var(--s1); }
.site-footer a { display: flex; align-items: center; min-height: var(--tap); padding: 0 var(--s1); margin-bottom: var(--s2); color: var(--charcoal); text-decoration: underline; text-underline-offset: 3px; font-size: 16px; }
.site-footer .place { margin-top: var(--s4); padding-top: var(--s3); border-top: 1px solid var(--muted); font-size: 14px; color: var(--charcoal); }
.site-footer .place strong { display: block; font: 600 18px/1.3 var(--font-display); color: var(--umber); }

/* chip as a link (shop filters work without script) */
.chips { display: flex; flex-wrap: wrap; gap: var(--s2); margin: 0; padding: 0; list-style: none; }
.chip { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--tap); padding: 0 var(--s4); font: 600 14px/1.2 var(--font-body); color: var(--charcoal); text-decoration: none; background: var(--ivory); border: 1.5px solid var(--muted); border-radius: var(--radius-pill); -webkit-tap-highlight-color: transparent; }
.chip .n { font-weight: 500; }
.chip:active { background: var(--sand); border-color: var(--umber); color: var(--umber); }
.chip[aria-current="true"] { background: var(--umber); border-color: var(--umber); color: var(--ivory); }
.chip[aria-current="true"]::before { content: "\\2713"; font-weight: 700; }
.chip.off { background: var(--sand); border: 1.5px dashed var(--muted); color: var(--muted); }
.sel { width: 100%; max-width: 20rem; min-height: 48px; padding: 0 var(--s3); font: 500 16px/1.4 var(--font-body); color: var(--charcoal); background: var(--ivory); border: 1.5px solid var(--muted); border-radius: var(--radius); }

.mock-note { padding: var(--s3) var(--s4); font-size: 14px; color: var(--muted); border-top: 1px dashed var(--muted); }
.state-label { margin-top: var(--s7); padding-top: var(--s5); border-top: 1px dashed var(--muted); font-size: 14px; color: var(--muted); }

@media (min-width: 768px) {
  .wrap { padding: 0 var(--s6); }
  .site-header { padding: var(--s2) var(--s6); }
  .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s4); }
  .site-footer { padding-left: var(--s6); padding-right: var(--s6); }
}
@media (max-width: 339px) { .logo { font-size: 22px; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }
`;

const shell = (title, comment, css, current, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="color-scheme" content="light">
<!--
${comment}
  Shared shell (header, breadcrumb, footer) from docs/design/mockups/patterns.html as fixed in DZ-2c. PROPOSAL until the owner approves.
  Plain HTML and CSS, zero JS. Real products and photos only. An OWNER marker (dashed box) marks a fact or photo only the owner can give.
-->
<style>${CSS}${css}</style>
</head>
<body>

<header class="site-header">
  <a class="logo" href="#">Tantu Kala</a>
  <div class="hdr-actions">
    <details class="menu"><summary class="hdr-btn"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg><span class="t-closed">Menu</span><span class="t-open">Close</span></summary>
      <nav class="menu-panel" aria-label="Main"><a href="#"${current === 'shop' ? ' aria-current="page"' : ''}>Collections</a><a href="#">Rakhis</a><a href="#">Jewellery</a><a href="#">Home decor</a><a href="#">Gifts &amp; combos</a><a href="#">Custom orders</a></nav></details>
    <a class="hdr-btn hdr-cart" href="#" aria-label="Cart"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7h12l-1 10H5L4 7zM7 7V5a3 3 0 016 0v2" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg></a>
  </div>
</header>

<main id="main">
${body}
</main>

<footer class="site-footer">
  <div class="groups">
    <div><h3>Shop</h3><a href="#">Rakhis</a><a href="#">Jewellery</a><a href="#">Home decor</a><a href="#">Gifts &amp; combos</a></div>
    <div><h3>Tantu Kala</h3><a href="#">Custom orders</a><a href="#">Our story</a><a href="#">Shipping &amp; returns</a><a href="#">Contact</a></div>
    <div class="wide"><h3>Say hello</h3><a href="mailto:tantu.kala@gmail.com">tantu.kala@gmail.com</a><a href="https://www.instagram.com/tantu_kala_/">@tantu_kala_ on Instagram</a></div>
  </div>
  <p class="place"><strong>Handmade in Delhi &amp; Pune</strong>© 2026 Tantu Kala</p>
</footer>
<p class="mock-note" data-mockup-only>Mockup for design review. The build drops this line.</p>
</body>
</html>
`;

const crumbs = (...items) => `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map((it, i) => i === items.length - 1 ? `<li><span aria-current="page">${it}</span></li>` : `<li><a href="#">${it}</a></li>`).join('')}</ol></nav>`;

// ================= SHOP LISTING =================
const avail = list.filter((p) => p.status !== 'sold_out');
const out = list.filter((p) => p.status === 'sold_out');
const ordered = [...avail, ...out]; // sold-out last (D-50)
const cardHtml = (p) => {
  const sold = p.status === 'sold_out';
  // Alt text is the catalog's own short description. Six of them use words our voice rules ban (exquisite, vibrant, curated), so those six are shortened to the plain facts in the same sentence.
  const ALT = {
    'moti-crochet-bracelet-rakhi-evil-eye-floral': 'A hand-crocheted bracelet-style rakhi with a central evil eye medallion and blue-and-white floral accents',
    'moti-bracelet-rakhi-mint-green': 'A densely woven crochet band in mint green with tiny pearl details',
    'flower-rakhi-red-mustard': 'A dual-layered crochet flower in red and mustard yellow',
    'triple-shankh-blossom-rakhi-pink': 'A pink crocheted blossom holding three miniature shankhs',
    'pearl-shell-rakhi': 'A hand-crafted rakhi combining natural shell accents and pearls',
    'bhaiya-bhabhi-rakhi-set': 'A matching crochet rakhi set for Bhaiya and Bhabhi',
  };
  const alt = esc(ALT[p.slug] || p.shortDescription.replace(/\.$/, ''));
  return `<li><a class="card${sold ? ' out' : ''}" href="#"><img src="${IMG}${p.image}" width="600" height="600" loading="lazy" decoding="async" alt="${alt}"><span class="body"><span class="name">${esc(clean(p.name))}</span>${sold ? '' : `<span class="price">₹${p.price}</span>`}<span class="avail">${sold ? 'Sold out' : 'Made to order'}</span></span></a></li>`;
};
const count = (f) => list.filter(f).length;
const typeCount = (t) => count((p) => p.tags.includes('type:' + t));
const T = [['rakhis', 'Rakhis'], ['jewellery', 'Jewellery'], ['home-decor', 'Home decor'], ['car-decor', 'Car decor'], ['office-decor', 'Office decor'], ['gifts-combos', 'Gifts & combos']];
const O = [['raksha-bandhan', 'Raksha Bandhan'], ['ganesh-chaturthi', 'Ganesh Chaturthi'], ['navratri', 'Navratri'], ['diwali', 'Diwali']];
const chip = (label, n, on, whyId) => n === 0
  ? `<li><a class="chip off" href="#${whyId}" aria-disabled="true">${esc(label)} <span class="n">0</span></a></li>`
  : `<li><a class="chip" href="#"${on ? ' aria-current="true"' : ''}>${esc(label)} <span class="n">${n}</span></a></li>`;
const chipsBlock = (selType, selOcc) => {
  const tCount = (t) => count((p) => p.tags.includes('type:' + t) && (!selOcc || p.tags.includes('occasion:' + selOcc)));
  const oCount = (o) => count((p) => p.tags.includes('occasion:' + o) && (!selType || p.tags.includes('type:' + selType)));
  return `<div class="fgroup"><h3 class="fl" id="ft">Type</h3><ul class="chips" aria-labelledby="ft">${T.map(([s, l]) => chip(l, tCount(s), s === selType, 'why-none')).join('')}</ul></div>
        <div class="fgroup"><h3 class="fl" id="fo">Occasion</h3><ul class="chips" aria-labelledby="fo">${O.map(([s, l]) => chip(l, oCount(s), s === selOcc, 'why-none')).join('')}</ul></div>`;
};
const sortBlock = `<div class="fgroup"><label class="fl" for="sort">Sort by</label><select id="sort" class="sel"><option>Featured</option><option>Price, low to high</option><option>Price, high to low</option></select></div>`;
const why = `<div id="why-none"><p class="why">Nothing for the dimmed chips yet: no home, car or office decor, and no Ganesh Chaturthi, Navratri or Diwali pieces.</p><a class="link-btn" href="#">Ask for a custom piece</a><p class="why">${owner('approve the three labels Home decor, Car decor, Office decor (taxonomy.mjs)')}</p></div>`;

const shopCss = `
.head { padding: var(--s2) 0 var(--s4); }
.head h1 { margin-top: var(--s2); }
.head p.lede { margin-top: var(--s3); max-width: 34em; }
details.filters { margin-top: var(--s2); }
details.filters > summary { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); min-height: 48px; padding: 0 var(--s4); font: 600 16px/1.2 var(--font-body); color: var(--umber); background: var(--ivory); border: 1.5px solid var(--umber); border-radius: var(--radius); list-style: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
details.filters > summary::-webkit-details-marker { display: none; }
details.filters > summary::after { content: "+"; font-size: 18px; }
details.filters[open] > summary::after { content: "\\2212"; }
details.filters > summary:active { background: var(--sand); }
.fpanel { display: grid; gap: var(--s5); padding: var(--s4) 0 var(--s2); }
.fl { display: block; margin: 0 0 var(--s2); font: 600 16px/1.3 var(--font-body); color: var(--umber); }
.why { font-size: 16px; max-width: 34em; }
.live { margin: var(--s4) 0; font-size: 16px; color: var(--charcoal); }
.live strong { font-weight: 700; }
.listing { padding-bottom: var(--s7); }
.sec-h { margin: var(--s7) 0 var(--s4); }
.empty { padding: var(--s5) var(--s4); border: 1.5px dashed var(--muted); border-radius: var(--radius); background: var(--ivory); display: grid; gap: var(--s3); justify-items: start; }
.empty p { max-width: 30em; }
.empty .btns { display: grid; gap: var(--s2); width: 100%; max-width: 24rem; }
.also .ph { aspect-ratio: 16 / 9; }
@media (min-width: 768px) { .fpanel { grid-template-columns: 1fr 1fr; align-items: start; } .fpanel .fgroup:last-child { grid-column: 1 / -1; } }
`;

const shopBody = `<div class="wrap listing">
  ${crumbs('Home', 'Shop')}
  <div class="head">
    <h1>Shop</h1>
    <p class="lede">Crochet, macramé and pipe cleaner gifts, made to order. Handmade in Delhi &amp; Pune.</p>
  </div>

  <!-- FILTERS: chips are plain links to landing pages, so they work with no script (LLD-03 section 4). Closed on a phone so the first pieces show without scrolling past ten chips. -->
  <details class="filters">
    <summary>Filter and sort</summary>
    <div class="fpanel">
      ${chipsBlock(null, null)}
      ${sortBlock}
      ${why}
    </div>
  </details>
  <p class="live" role="status">Showing <strong>${list.length} pieces</strong></p>

  <ul class="grid">
    ${ordered.map(cardHtml).join('\n    ')}
  </ul>
  <p style="margin-top:var(--s4)">${owner('show the 10% price cut on cards, or not (D-09)')} Prices shown are the catalog prices.</p>

  <!-- STATES FOR REVIEW: the build shows these only when they apply -->
  <div class="state-label" data-mockup-only>State for review 1 of 3: the filter panel open, Jewellery and Raksha Bandhan chosen. Counts follow the "what would I get if I tapped this" rule (LLD-03 section 3). The sort stays; the live line says 6 pieces.</div>
  <details class="filters" open style="margin-top:var(--s4)">
    <summary>Filter and sort</summary>
    <div class="fpanel">
      ${chipsBlock('jewellery', 'raksha-bandhan')}
      ${sortBlock}
      <a class="link-btn" href="#" style="justify-self:start">Clear all</a>
    </div>
  </details>
  <p class="live" role="status">Showing <strong>6 pieces</strong></p>

  <div class="state-label" data-mockup-only>State for review 2 of 3: the "Also good for" group. It appears under an occasion's own pieces and holds pieces tagged for any occasion. No piece in the catalog is tagged that way today, so the frame below is empty on purpose.</div>
  <section class="also" aria-labelledby="h-also">
    <h2 class="sec-h" id="h-also">Also good for Raksha Bandhan</h2>
    <div class="ph">No piece is tagged for any occasion yet<br>${owner('which pieces are good for every occasion?')}</div>
  </section>

  <div class="state-label" data-mockup-only>State for review 3 of 3: empty results (CAT-2b). Only reachable from an old or edited link, since dimmed chips cannot be chosen. Drawn for Jewellery plus Diwali.</div>
  <section class="empty" style="margin-top:var(--s4)" aria-labelledby="h-empty">
    <h2 id="h-empty" style="font-size:22px">Nothing matches Jewellery and Diwali yet</h2>
    <p>Take one filter off to see pieces, or ask us to make something new.</p>
    <div class="btns">
      <a class="btn btn--secondary full" href="#">Remove Diwali: 6 pieces</a>
      <span class="btn btn--secondary full" aria-disabled="true">Remove Jewellery: 0 pieces</span>
      <a class="btn full" href="#">Clear all: ${list.length} pieces</a>
    </div>
    <a class="link-btn" href="#">Start a custom order</a>
  </section>
</div>`;

fs.writeFileSync('docs/design/mockups/catalog-nav.html', shell('Tantu Kala: shop listing (DZ-2c redraw)', `  Shop listing, redrawn in DZ-2c (CAT-2, CAT-2a, CAT-2b). Chips are links first; the island adds live filtering and sorting.
  Names, prices and photos: src/data/products.json (26 pieces: 25 available, 1 sold out last, D-50). A name's " - " becomes a comma. The sold-out piece has no price in the catalog, so none is drawn.
  Counts are computed from the catalog tags, not typed in.`, shopCss, 'shop', shopBody));

// ================= ABOUT =================
const aboutCss = `
.page { padding-top: var(--s2); padding-bottom: var(--s7); }
.page h1 { margin-top: var(--s2); }
.lede { margin-top: var(--s3); max-width: 34em; font-size: 18px; line-height: 1.55; }
.prose { margin-top: var(--s5); display: grid; gap: var(--s4); max-width: 34em; }
.crafts { margin-top: var(--s7); }
.crafts h2 { margin-bottom: var(--s4); }
.craft-main { display: grid; gap: var(--s4); background: var(--sand); border-radius: var(--radius); overflow: hidden; }
.craft-main img { width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: cover; }
.craft-main .txt { padding: 0 var(--s4) var(--s4); display: grid; gap: var(--s2); }
.craft-row { display: grid; gap: var(--s1); padding: var(--s4) 0; border-bottom: 1px solid var(--sand); }
.craft-row h3 { font: 600 22px/1.2 var(--font-display); }
.process { margin-top: var(--s7); display: grid; gap: var(--s5); }
.steps { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--s4); counter-reset: s; max-width: 34em; }
.steps li { counter-increment: s; display: grid; grid-template-columns: var(--s6) 1fr; gap: var(--s3); align-items: start; }
.steps li::before { content: counter(s); display: grid; place-items: center; width: var(--s6); height: var(--s6); border: 1.5px solid var(--umber); border-radius: 50%; font: 700 16px/1 var(--font-body); color: var(--umber); }
.making .ph { aspect-ratio: 4 / 3; margin-top: var(--s5); }
.cta { margin-top: var(--s7); background: var(--sand); border-radius: var(--radius); padding: var(--s5) var(--s4); display: grid; gap: var(--s3); justify-items: start; }
.cta p { max-width: 30em; }
@media (min-width: 768px) {
  .page .cols { display: grid; grid-template-columns: 1.2fr 1fr; gap: var(--s7); align-items: start; }
  .making .ph { aspect-ratio: 4 / 5; margin-top: var(--s6); }
  .craft-main { grid-template-columns: 1fr 1fr; align-items: center; }
  .craft-main .txt { padding: var(--s4) var(--s4) var(--s4) 0; }
  .craft-main img { aspect-ratio: 1 / 1; }
  .process { grid-template-columns: 1fr 1fr; gap: var(--s7); align-items: start; }
}
`;
const aboutBody = `<div class="wrap page">
  ${crumbs('Home', 'Our story')}
  <div class="cols">
    <div>
      <h1>Our story</h1>
      <p class="lede">Tantu Kala means “the art of thread”. We make crochet, macramé and pipe cleaner gifts by hand, to order, in Delhi and Pune.</p>
      <div class="prose">
        <p>It began quietly: a ball of cotton yarn, a hook and a few unhurried evenings. A hobby became a habit, and the habit became pieces we wanted to share.</p>
        <p>Each piece is made one knot at a time, in small batches, so no two are exactly alike. A slightly fuller petal or a knot that sits a little differently is the mark of a person's hands, not a flaw.</p>
        <p>${owner('who makes the pieces, in a line or two: names, or just "a small family studio"?')}</p>
      </div>
    </div>
    <div class="making">
      <div class="ph">Photo needed: hands at work<br>${owner('a real photo of a piece being made')}</div>
    </div>
  </div>

  <section class="crafts" aria-labelledby="h-crafts">
    <h2 id="h-crafts">Three crafts</h2>
    <div class="craft-main">
      <img src="${IMG}crescent-evil-eye-rakhi-navy.jpg" width="1200" height="1200" loading="lazy" alt="A navy and white crochet crescent rakhi holding a blue evil eye charm">
      <div class="txt">
        <h3>Crochet</h3>
        <p>Soft cotton yarn, worked by hand. We fuss over colour, finish and the way a rakhi sits on the wrist.</p>
        <a class="link-btn" href="#" style="justify-self:start">See the crochet rakhis</a>
      </div>
    </div>
    <div class="craft-row"><h3>Macramé</h3><p>${owner('one or two lines on what you make in macramé')}</p></div>
    <div class="craft-row"><h3>Pipe cleaner</h3><p>${owner('one or two lines on what you make with pipe cleaner')}</p></div>
  </section>

  <section class="process" aria-labelledby="h-process">
    <div>
      <h2 id="h-process">Made to order</h2>
      <p style="margin-top:var(--s3);max-width:30em">When you order a piece, it is made for you. Here is how an order goes.</p>
    </div>
    <ol class="steps">
      <li><span>You choose a piece and see the final total before you place the order.</span></li>
      <li><span>You pay that exact amount by UPI. The total does not change after the order is recorded.</span></li>
      <li><span>We check your payment. Your piece is made by hand and shipped, by default with India Post Speed Post. ${owner('how long does a piece take to make and reach the buyer? (IN-35)')}</span></li>
    </ol>
  </section>

  <section class="cta" aria-labelledby="h-cta">
    <h2 id="h-cta" style="font-size:22px">Looking for something of your own?</h2>
    <p>A custom order sends us a request, not an order, and there is no price on it yet.</p>
    <a class="btn full" href="#" style="max-width:24rem">Start a custom order</a>
    <a class="link-btn" href="#">Shop the pieces</a>
  </section>
</div>`;
fs.writeFileSync('docs/design/mockups/about.html', shell('Tantu Kala: our story (DZ-2c redraw)', `  About, redrawn in DZ-2c (PG-1). Facts come from: the current About page (src/pages/about.astro: the cotton yarn and hook start, small batches, no two alike, soft cotton, "the art of thread"), docs/truth/PRODUCT.md (crochet, macramé, pipe cleaner; made to order; Delhi and Pune; the order flow; India Post Speed Post as default courier D-12) and the catalog.
  Everything else is an owner marker. No founder story, years, numbers or awards. There is no making photo in public/images, so the frame is empty and marked.`, aboutCss, 'about', aboutBody));

// ================= CONTACT =================
const contactCss = `
.page { padding-top: var(--s2); padding-bottom: var(--s7); max-width: 40rem; }
.page h1 { margin-top: var(--s2); }
.lede { margin-top: var(--s3); max-width: 34em; }
.primary { margin-top: var(--s5); display: grid; gap: var(--s2); max-width: 24rem; }
.methods { margin: var(--s5) 0 0; padding: 0; list-style: none; border-top: 1px solid var(--sand); }
.methods li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s1) var(--s3); min-height: 56px; padding: var(--s2) 0; border-bottom: 1px solid var(--sand); }
.methods .k { font-weight: 700; color: var(--umber); }
.methods .v { color: var(--charcoal); }
.methods a.v { color: var(--text-terracotta); display: inline-flex; align-items: center; min-height: var(--tap); text-underline-offset: 3px; }
.methods .row-l { display: grid; gap: var(--s1); min-width: 0; }
.copy { min-height: var(--tap); min-width: var(--tap); padding: 0 var(--s4); font: 600 16px/1 var(--font-body); color: var(--umber); background: var(--ivory); border: 1.5px solid var(--umber); border-radius: var(--radius); }
.copy:active { background: var(--sand); }
.note { margin-top: var(--s5); max-width: 34em; }
.custom { margin-top: var(--s5); background: var(--sand); border-radius: var(--radius); padding: var(--s4); display: grid; gap: var(--s2); justify-items: start; }
.custom p { max-width: 30em; }
`;
const contactBody = `<div class="wrap page">
  ${crumbs('Home', 'Contact')}
  <h1>Contact</h1>
  <p class="lede">We are a small handmade studio. The fastest way to reach us is WhatsApp or an Instagram message.</p>
  <div class="primary"><a class="btn full" href="https://wa.me/918999282304">Message us on WhatsApp</a></div>

  <ul class="methods" aria-label="Other ways to reach us">
    <li><span class="k">WhatsApp</span><span class="v">+91 89992 82304</span></li>
    <li><span class="k">Instagram</span><a class="v" href="https://www.instagram.com/tantu_kala_/">@tantu_kala_</a></li>
    <li><span class="k">Facebook</span><a class="v" href="https://www.facebook.com/share/1CjoDUUpzU/">Our Facebook page</a></li>
    <li><span class="row-l"><span class="k">Email</span><span class="v">tantu.kala@gmail.com</span></span><span style="display:flex;gap:var(--s2);align-items:center"><button class="copy" type="button">Copy</button><a class="link-btn" href="mailto:tantu.kala@gmail.com">Email us</a></span></li>
  </ul>

  <p class="note">We deliver from Delhi and Pune. There is no shop to visit.</p>
  <p class="note">Ordering? Add pieces to your cart and check out. You do not need to message us first.</p>

  <div class="custom">
    <h2 style="font-size:22px">Want something made new?</h2>
    <p>Tell us your idea. This sends a request, not an order, and there is no price on it yet.</p>
    <a class="btn btn--secondary" href="#">Start a custom order</a>
  </div>
</div>`;
fs.writeFileSync('docs/design/mockups/contact.html', shell('Tantu Kala: contact (DZ-2c redraw)', `  Contact, redrawn in DZ-2c (PG-1). Methods exactly as src/config/site.mjs: WhatsApp 918999282304 (shown as +91 89992 82304, spacing only), Instagram @tantu_kala_, the Facebook share link, tantu.kala@gmail.com.
  No response-time line: the config has none, so none is drawn. "Delivery only, no shop" is docs/truth/PRODUCT.md. The Copy button is an island in the build (as on the current page); here it is drawn static.
  The custom-order sentence is the one already on the product page (D-04).`, contactCss, 'contact', contactBody));

// ================= 404 =================
const nfCss = `
.page { padding-top: var(--s6); padding-bottom: var(--s8); max-width: 34rem; }
.page .code { font-size: 14px; font-weight: 600; color: var(--muted); }
.page h1 { margin-top: var(--s2); }
.page .lede { margin-top: var(--s3); }
.actions { margin-top: var(--s5); display: grid; gap: var(--s3); max-width: 24rem; }
.actions .link-btn { justify-self: start; }
`;
const nfBody = `<div class="wrap page">
  <p class="code">Error 404</p>
  <h1>We can't find that page</h1>
  <p class="lede">The link may be old, or the page may have moved. These three will get you back.</p>
  <div class="actions">
    <a class="btn full" href="#">Shop the pieces</a>
    <a class="btn btn--secondary full" href="#">Start a custom order</a>
    <a class="link-btn" href="#">Go to the home page</a>
  </div>
</div>`;
fs.writeFileSync('docs/design/mockups/404.html', shell('Tantu Kala: page not found (DZ-2c redraw)', `  404, redrawn in DZ-2c (PG-1). Short and kind, three links: Shop, Custom order, Home. The old line "This page knotted itself away" is dropped for plain words; nothing blames the visitor.`, nfCss, '404', nfBody));
console.log('ok', list.length, 'products');
