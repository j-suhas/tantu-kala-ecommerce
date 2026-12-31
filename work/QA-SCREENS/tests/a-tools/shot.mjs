import {ctx,ready,scrollAll} from './lib.mjs';
const [,,scr,urls,mode='',tag='']=process.argv;
for(const s of scr.split(',')){const {br,c}=await ctx(s,mode==='forced'?{forcedColors:'active'}:{});const p=await c.newPage();for(const u of urls.split(',')){await p.goto(u);await ready(p);if(mode==='open')await p.evaluate(()=>document.querySelectorAll('details:not(.menu)').forEach(d=>d.open=true));if(/^text/.test(mode))await p.addStyleTag({content:`html{font-size:${+mode.slice(4)*0.16}px !important}`});await scrollAll(p);await p.waitForTimeout(150);
 await p.screenshot({path:`shots/${tag}${s}${u.replace(/[\/?&=]/g,'_')}${mode}.png`,fullPage:mode!=='top',scale:'css'});}await br.close();}
