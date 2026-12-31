import {ctx,pages,LOOK,COVER,scrollAll,ready,watch} from './lib.mjs';
const names=process.argv[2].split(',');const mode=process.argv[3]||'';const only=process.argv[4];
const extra=mode==='dark'?{colorScheme:'dark'}:mode==='forced'?{forcedColors:'active'}:mode==='nojs'?{javaScriptEnabled:false}:{};
for(const s of names){const {br,c}=await ctx(s,extra);const p=await c.newPage();const agg=new Map();let n=0;const bag=[];watch(p,bag);
 for(const u of pages()){if(only&&!new RegExp(only).test(u))continue;bag.length=0;await p.goto(u,{waitUntil:'load'});if(mode!=='nojs')await ready(p);
  if(/^text/.test(mode))await p.addStyleTag({content:`html{font-size:${+mode.slice(4)*0.16}px !important}`});
  if(mode==='open'||process.env.OPEN)await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{if(!d.matches('.menu'))d.open=true}));if(mode!=='nojs')await scrollAll(p);await p.waitForTimeout(80);
  const r=mode==='nojs'?bag:[...bag,...await p.evaluate(LOOK),...await p.evaluate(COVER)];n++;
  for(const x of r){const k=JSON.stringify(x);if(!agg.has(k))agg.set(k,[]);agg.get(k).push(u)}}
 console.log(`== ${s} ${mode} pages ${n}`);for(const [k,v] of agg)console.log(' ',k,'  x'+v.length,v.slice(0,2).join(' '));await br.close();}
