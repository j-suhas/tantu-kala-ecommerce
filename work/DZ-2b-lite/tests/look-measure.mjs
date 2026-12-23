// look tester's own measurement (independent of the builder's measure.mjs).
// Run: TK_UAT_SLOT=4 node work/DZ-2b-lite/tests/look-measure.mjs <playwright-dir> <width,width>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
const widths = (process.argv[3] || '320,412').split(',').map(Number);
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
const lum = (c) => { const [r,g,b] = c.map(v => { v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*r+0.7152*g+0.0722*b; };
const ratio = (a,b) => { const [x,y] = [lum(a),lum(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); };
for (const p of ['homepage','product-detail']) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve('docs/design/mockups/'+p+'.html')).href);
  await page.waitForLoadState('load');
  const r = await page.evaluate(() => {
    const de = document.documentElement;
    const o = { scrollW: de.scrollWidth, clientW: de.clientWidth, bodyScrollW: document.body.scrollWidth, pageH: de.scrollHeight, tapSmall: [], tapGap: [], text: {}, contrast: [], clipped: [], overlaps: [], fonts: [...new Set([...document.querySelectorAll('body *')].map(e=>getComputedStyle(e).fontFamily.split(',')[0]))] };
    const bgOf = (el) => { let e = el; while (e) { const b = getComputedStyle(e).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; e = e.parentElement; } return 'rgb(250, 243, 231)'; };
    const taps = [];
    for (const el of document.querySelectorAll('a, button, input, summary')) {
      if (el.closest('.menu-panel')) continue;
      const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
      const lbl = (el.textContent||el.getAttribute('aria-label')||el.className).trim().slice(0,28);
      taps.push({ lbl, x:b.left, y:b.top+scrollY, w:b.width, h:b.height });
      if (b.width < 43.5 || b.height < 43.5) o.tapSmall.push(lbl+' '+Math.round(b.width)+'x'+Math.round(b.height));
    }
    // 8 px spacing between adjacent targets
    for (let i=0;i<taps.length;i++) for (let j=i+1;j<taps.length;j++) { const a=taps[i], c=taps[j];
      const dx = Math.max(a.x-(c.x+c.w), c.x-(a.x+a.w), 0), dy = Math.max(a.y-(c.y+c.h), c.y-(a.y+a.h), 0);
      if (dx < 8 && dy < 8 && !(dx===0&&dy===0&&false)) { if (Math.hypot(dx,dy) < 8) o.tapGap.push(a.lbl+' | '+c.lbl+' gap '+Math.round(Math.hypot(dx,dy))); } }
    const seen = {};
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = walker.nextNode())) { const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; const cs = getComputedStyle(el); if (cs.display==='none') continue;
      const fs = parseFloat(cs.fontSize); const key = fs+'px'; (seen[key] ||= []).push(t.slice(0,30)); 
      const m = (s)=>s.match(/[\d.]+/g).slice(0,3).map(Number);
      o.contrast.push({ t: t.slice(0,24), fs, fg: m(cs.color), bg: m(bgOf(el)) });
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') o.clipped.push(el.className+' '+t.slice(0,20)); }
    for (const k in seen) o.text[k] = { count: seen[k].length, sample: [...new Set(seen[k])].slice(0,6) };
    o.imgs = [...document.images].map(i=>({ src:i.getAttribute('src').split('/').pop(), ok:i.naturalWidth>0, alt:(i.alt||'').length, w:Math.round(i.getBoundingClientRect().width), h:Math.round(i.getBoundingClientRect().height) }));
    o.broken = o.imgs.filter(i=>!i.ok).map(i=>i.src);
    const hero = document.querySelector('h1').getBoundingClientRect(); o.h1 = { top: Math.round(hero.top+scrollY), fs: getComputedStyle(document.querySelector('h1')).fontSize };
    return o;
  });
  // contrast
  const bad = r.contrast.filter(c => { const need = (c.fs>=24 || (c.fs>=18.66)) ? 3 : 4.5; return ratio(c.fg,c.bg) < need; }).map(c=>c.t+' '+c.fs+'px '+ratio(c.fg,c.bg).toFixed(2));
  const under16 = Object.entries(r.text).filter(([k])=>parseFloat(k)<16).map(([k,v])=>k+': '+v.count+' runs e.g. '+JSON.stringify(v.sample.slice(0,4)));
  console.log('\n=== '+p+' @'+w);
  console.log('scrollW',r.scrollW,'clientW',r.clientW,'bodyScrollW',r.bodyScrollW,'pageH',r.pageH,'h1',JSON.stringify(r.h1));
  console.log('tapSmall',JSON.stringify(r.tapSmall));
  console.log('tapGap<8px',JSON.stringify([...new Set(r.tapGap)].slice(0,12)));
  console.log('clipped',JSON.stringify(r.clipped),'broken',JSON.stringify(r.broken));
  console.log('contrast fails',JSON.stringify(bad));
  console.log('text sizes',JSON.stringify(Object.fromEntries(Object.entries(r.text).map(([k,v])=>[k,v.count]))));
  console.log('under16',JSON.stringify(under16,null,0));
  console.log('fonts',JSON.stringify(r.fonts));
  await page.screenshot({ path: process.env.SHOT_DIR+'/'+p+'-'+w+'.png', fullPage: true });
  await ctx.close();
}
await browser.close();
