// DZ-2a measure script. Loads docs/design/mockups/patterns.html over file:// (no server, so no port;
// TK_UAT_SLOT is therefore unused). Writes work/DZ-2a/measure.md.
// Run: TK_UAT_SLOT=7 node work/DZ-2a/measure.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(here, '../../docs/design/mockups/patterns.html');
const url = pathToFileURL(file).href;
const html = readFileSync(file, 'utf8');
const WIDTHS = [320, 360, 412];

const TOKENS = ['#4D3126', '#B5603A', '#C99A44', '#FAF3E7', '#EDE1CC', '#33241E', '#6B7A5E', '#6E2E33', '#6F6053', '#9A4D2C', '#56634A'];
const lines = [];
const fails = [];
const out = (s = '') => lines.push(s);

// ---- static checks on the source ----
const hexes = [...new Set((html.match(/#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b/g) || []).map((h) => h.toUpperCase()))];
const strayHex = hexes.filter((h) => !TOKENS.includes(h));
const staticChecks = [
  ['Only token hex values in the file', strayHex.length === 0, strayHex.length ? 'stray: ' + strayHex.join(', ') : `${hexes.length} distinct hex, all tokens`],
  ['No 100vh', !/100vh/.test(html), ''],
  ['prefers-reduced-motion rule present', /prefers-reduced-motion:\s*reduce/.test(html), ''],
  ['Focus ring token defined (--focus-width, --focus-offset, --focus-color)', /--focus-width/.test(html) && /--focus-offset/.test(html) && /--focus-color/.test(html), ''],
  ['Footer says "Handmade in Delhi & Pune"', /Handmade in Delhi &amp; Pune/.test(html), ''],
  ['No <script> and no external request', !/<script/i.test(html) && !/(src|href)=["']https?:/i.test(html), ''],
  ['Retired #A08D7C / #9C8A76 absent', !/A08D7C|9C8A76/i.test(html), ''],
  ['No uppercase or letter-spacing on labels (D-90)', !/text-transform\s*:\s*uppercase|letter-spacing/.test(html), ''],
  ['Every section marked static or island', (html.match(/class="spec"/g) || []).length === (html.match(/class="spec-head"><h2[^>]*>[^<]*<\/h2><span class="kind(?: island)?">(Static|Island)/g) || []).length,`${(html.match(/class="spec"/g) || []).length} sections`],
];

// ---- colour maths ----
const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const browser = await chromium.launch();
const results = [];
for (const w of WIDTHS) {
  const page = await browser.newPage({ viewport: { width: w, height: 800 } });
  await page.goto(url);
  const r = await page.evaluate(() => {
    const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { rgb: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 }; };
    const visible = (el) => { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const bgOf = (el) => {
      for (let e = el; e; e = e.parentElement) { const p = parse(getComputedStyle(e).backgroundColor); if (p.a > 0.99) return p.rgb; }
      return [255, 255, 255];
    };
    const sel = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '') + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24) + '"';
    const res = { overflow: document.documentElement.scrollWidth - window.innerWidth, taps: [], inputs: [], small: [], text: [], touching: [] };

    const tapEls = [...document.querySelectorAll('a[href], button, summary, input, textarea, select')].filter(visible);
    const rects = [];
    for (const el of tapEls) {
      const b = el.getBoundingClientRect();
      res.taps.push({ s: sel(el), w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10, ok: b.width >= 43.9 && b.height >= 43.9 });
      rects.push({ s: sel(el), b });
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) {
        const fs = parseFloat(getComputedStyle(el).fontSize);
        res.inputs.push({ s: sel(el), h: Math.round(b.height * 10) / 10, fs, ok: b.height >= 43.9 && fs >= 16 });
      }
    }
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].b, c = rects[j].b;
      const gx = Math.max(a.left - c.right, c.left - a.right), gy = Math.max(a.top - c.bottom, c.top - a.bottom);
      if (gx < 8 && gy < 8 && Math.max(gx, gy) >= -0.5) { // neighbouring, not nested
        const inner = (a.left <= c.left && a.right >= c.right && a.top <= c.top && a.bottom >= c.bottom) || (c.left <= a.left && c.right >= a.right && c.top <= a.top && c.bottom >= a.bottom);
        if (!inner && (gx < 8 && gy < 8)) res.touching.push(`${rects[i].s} | ${rects[j].s} gap ${Math.round(Math.max(gx, gy))}px`);
      }
    }

    // text nodes
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const n = walker.currentNode; const t = n.textContent.trim(); if (!t) continue;
      const el = n.parentElement; if (!el || ['STYLE', 'SCRIPT', 'TITLE'].includes(el.tagName) || !visible(el)) continue;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize);
      if (fs < 12) res.small.push(`${sel(el)} ${fs}px`);
      const fg = parse(cs.color); const bg = bgOf(el);
      const key = sel(el) + cs.color + bg.join();
      if (seen.has(key)) continue; seen.add(key);
      const dis = el.closest('[disabled]') !== null;
      res.text.push({ s: sel(el), fg: fg.rgb, bg, fs, bold: parseInt(cs.fontWeight, 10) >= 700, dis, kind: 'text' });
    }
    // pseudo content
    for (const el of document.querySelectorAll('*')) {
      if (!visible(el)) continue;
      for (const ps of ['::before', '::after']) {
        const cs = getComputedStyle(el, ps);
        if (cs.content && cs.content !== 'none' && cs.content !== 'normal' && cs.content !== '""' && cs.display !== 'none') {
          res.text.push({ s: sel(el) + ps + ' ' + cs.content, fg: parse(cs.color).rgb, bg: bgOf(el), fs: parseFloat(cs.fontSize), bold: parseInt(cs.fontWeight, 10) >= 700, dis: el.closest('[disabled]') !== null, kind: 'pseudo' });
        }
      }
    }
    // non-text boundaries: input and chip borders against their surroundings
    res.borders = [...document.querySelectorAll('.input, .chip:not([disabled]), .step-btn:not([disabled]), .btn--secondary:not([disabled]), .hdr-btn')].filter(visible).map((el) => {
      const cs = getComputedStyle(el); return { s: sel(el), bc: parse(cs.borderTopColor).rgb, bg: bgOf(el.parentElement), w: parseFloat(cs.borderTopWidth) };
    });
    return res;
  });

  // real keyboard focus ring
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return { w: cs.outlineWidth, st: cs.outlineStyle, off: cs.outlineOffset, el: document.activeElement.tagName }; });
  await page.close();
  results.push({ w, r, ring });
}
await browser.close();

// ---- report ----
out('# DZ-2a measure report');
out('');
out(`Script: \`work/DZ-2a/measure.mjs\` · target: \`docs/design/mockups/patterns.html\` over file:// · Chromium via Playwright · widths ${WIDTHS.join(', ')} px · generated ${new Date().toISOString().slice(0, 10)}.`);
out('');
out('## Source checks');
out('| Check | Result | Note |'); out('| --- | --- | --- |');
for (const [n, ok, note] of staticChecks) { out(`| ${n} | ${ok ? 'pass' : 'FAIL'} | ${note} |`); if (!ok) fails.push(n); }
out('');
out('## Token contrast on Warm Ivory and Clay Sand (D-89 values)');
out('| Token | on ivory | on sand |'); out('| --- | --- | --- |');
const ivory = hexRgb('#FAF3E7'), sand = hexRgb('#EDE1CC');
for (const [n, h] of [['Muted #6F6053', '#6F6053'], ['Text terracotta #9A4D2C', '#9A4D2C'], ['Text sage #56634A', '#56634A'], ['Umber', '#4D3126'], ['Charcoal', '#33241E'], ['Rosewood', '#6E2E33'], ['Terracotta (accent)', '#B5603A'], ['Sage (accent)', '#6B7A5E'], ['Mustard (decor)', '#C99A44']]) {
  out(`| ${n} | ${ratio(hexRgb(h), ivory).toFixed(2)}:1 | ${ratio(hexRgb(h), sand).toFixed(2)}:1 |`);
}
out('| Ivory on Umber (primary button) | ' + ratio(ivory, hexRgb('#4D3126')).toFixed(2) + ':1 | |');
out('| Ivory on Terracotta (not used for 16 px text) | ' + ratio(ivory, hexRgb('#B5603A')).toFixed(2) + ':1 | |');
out('');
for (const { w, r, ring } of results) {
  out(`## ${w} px`);
  const f = [];
  out(`- Horizontal overflow: ${r.overflow <= 0 ? 'pass (0 px)' : 'FAIL ' + r.overflow + ' px'}`);
  if (r.overflow > 0) f.push(`overflow ${r.overflow}px`);
  const badTap = r.taps.filter((t) => !t.ok);
  out(`- Tap targets: ${r.taps.length} visible, ${badTap.length} under 44x44 ${badTap.length ? 'FAIL' : '(pass)'}`);
  badTap.forEach((t) => { out(`  - ${t.s}: ${t.w}x${t.h}`); f.push('tap ' + t.s); });
  const badIn = r.inputs.filter((t) => !t.ok);
  out(`- Inputs: ${r.inputs.length}, ${badIn.length} under 44 px tall or under 16 px text ${badIn.length ? 'FAIL' : '(pass)'}`);
  badIn.forEach((t) => { out(`  - ${t.s}: h ${t.h}, font ${t.fs}`); f.push('input ' + t.s); });
  out(`- Text under 12 px: ${r.small.length} ${r.small.length ? 'FAIL' : '(pass)'}`);
  r.small.forEach((t) => { out(`  - ${t}`); f.push('small ' + t); });
  let n = 0, worst = 99, worstS = '', exempt = 0;
  const bad = [];
  for (const t of r.text) {
    const c = ratio(t.fg, t.bg);
    const large = t.fs >= 24 || (t.fs >= 18.66 && t.bold);
    const need = large ? 3 : 4.5;
    if (t.dis) { exempt++; if (c < worst) { } continue; }
    n++;
    if (c < worst) { worst = c; worstS = t.s; }
    if (c < need) bad.push(`${t.s}: ${c.toFixed(2)}:1 (needs ${need})`);
  }
  out(`- Text contrast: ${n} text and pseudo-content pairs checked, lowest ${worst.toFixed(2)}:1 (${worstS}); ${bad.length} fail ${bad.length ? 'FAIL' : '(pass)'}. ${exempt} disabled-control pairs exempt (WCAG 1.4.3), listed below.`);
  bad.forEach((b) => { out(`  - ${b}`); f.push('contrast ' + b); });
  const dis = r.text.filter((t) => t.dis).map((t) => `${t.s} ${ratio(t.fg, t.bg).toFixed(2)}:1`);
  if (w === 360) out(`  - disabled pairs (informational): ${[...new Set(dis)].join('; ')}`);
  const nb = r.borders.filter((b) => ratio(hexRgb ? b.bc : b.bc, b.bg) < 3);
  out(`- Control borders vs surround (non-text 3:1): ${r.borders.length} checked, ${nb.length} under 3:1 ${nb.length ? 'FAIL' : '(pass)'}`);
  nb.forEach((b) => { out(`  - ${b.s}: ${ratio(b.bc, b.bg).toFixed(2)}:1`); f.push('border ' + b.s); });
  out(`- Keyboard focus ring on first Tab (${ring.el}): outline ${ring.w} ${ring.st}, offset ${ring.off} ${ring.st !== 'none' && parseFloat(ring.w) >= 2 ? '(pass)' : 'FAIL'}`);
  if (!(ring.st !== 'none' && parseFloat(ring.w) >= 2)) f.push('focus ring');
  if (!r.touching.length) out('- Targets closer than 8 px: 0 found (the check ran; it prints a list only when something is found)');
  if (r.touching.length) { out(`- Targets closer than 8 px (informational, MOBILE-UX asks 8 px; list rows that touch are noted): ${r.touching.length}`); [...new Set(r.touching)].slice(0, 12).forEach((t) => out(`  - ${t}`)); }
  if (f.length) fails.push(`${w}px: ${f.length} finding(s)`);
  out('');
}
out('## Not measured');
out('- 200% text size: the sheet sets sizes in px, so browser text zoom was not emulated. 320 px with wrapping text is the nearest proxy (checked above). Unmeasured.');
out('- Keyboard-open behaviour on a real phone and the Instagram/WhatsApp in-app browsers: unmeasured (needs a device).');
out('- Real Fraunces and Karla: the sheet uses fallback fonts (Georgia, system sans); text widths will differ slightly in the build. Unmeasured.');
out('- Pressed and focus states are drawn with helper classes; the matching real `:active` rules are the same declarations but were not triggered by the script.');
out('');
out(`## Result: ${fails.length ? 'FAILURES, see lists above' : 'zero failures'}`);
writeFileSync(path.resolve(here, 'measure.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
