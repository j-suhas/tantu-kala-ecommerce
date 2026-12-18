// slices at 360 for eyes, 200% text emulation, logo room at 340/360, 768 and 1280 look
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
const out = process.env.SHOT_DIR;
const browser = await chromium.launch();
for (const p of ['homepage','product-detail']) {
  const url = pathToFileURL(path.resolve('docs/design/mockups/'+p+'.html')).href;
  // slices at 360
  let ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  let page = await ctx.newPage(); await page.goto(url);
  const H = await page.evaluate(()=>document.documentElement.scrollHeight);
  for (let i=0, y=0; y<H; i++, y+=900) await page.screenshot({ path: `${out}/${p}-360-s${i}.png`, fullPage: true, clip: { x:0, y, width:360, height: Math.min(900, H-y) } });
  // menu open
  await page.click('summary'); await page.screenshot({ path: `${out}/${p}-360-menu.png`, clip:{x:0,y:0,width:360,height:520} });
  await ctx.close();
  // logo room at 340/360 (+ widths)
  for (const w of [320,339,340,360]) {
    ctx = await browser.newContext({ viewport: { width: w, height: 800 } }); page = await ctx.newPage(); await page.goto(url);
    const r = await page.evaluate(()=>{ const l=document.querySelector('.logo'); const a=document.querySelector('.hdr-actions').getBoundingClientRect(); return { logoScroll:l.scrollWidth, logoClient:l.clientWidth, fs:getComputedStyle(l).fontSize, actionsLeft:Math.round(a.left), logoRight: Math.round(l.getBoundingClientRect().right) }; });
    console.log(p,'header',w,JSON.stringify(r)); await ctx.close();
  }
  // 200% text emulation at 360: double every computed font-size
  ctx = await browser.newContext({ viewport: { width: 360, height: 800 } }); page = await ctx.newPage(); await page.goto(url);
  const r = await page.evaluate(()=>{ const els=[...document.querySelectorAll('body *')]; const fs=els.map(e=>parseFloat(getComputedStyle(e).fontSize)); els.forEach((e,i)=>{ e.style.fontSize=(fs[i]*2)+'px'; });
    const de=document.documentElement; const clipped=[]; for (const e of els){ const cs=getComputedStyle(e); if ((cs.overflow!=='visible') && e.scrollWidth>e.clientWidth+1 && !e.closest('.gal-strip') ) clipped.push(e.tagName+'.'+e.className+' '+e.scrollWidth+'>'+e.clientWidth+' "'+(e.textContent||'').trim().slice(0,20)+'"'); }
    const over=[...els].filter(e=>e.getBoundingClientRect().right>de.clientWidth+1 && !e.closest('.gal-strip')).map(e=>e.tagName+'.'+e.className).slice(0,8);
    return { scrollW:de.scrollWidth, clientW:de.clientWidth, clipped, over }; });
  console.log(p,'200% text @360',JSON.stringify(r));
  await page.screenshot({ path: `${out}/${p}-360-200pct-top.png`, clip:{x:0,y:0,width:360,height:900} });
  await ctx.close();
  // desktop views
  for (const w of [768,1280]) { ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); page = await ctx.newPage(); await page.goto(url); await page.screenshot({ path: `${out}/${p}-${w}.png`, fullPage: true }); await ctx.close(); }
}
await browser.close();
