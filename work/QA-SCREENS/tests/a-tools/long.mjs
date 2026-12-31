// translated page: texts 40% longer / Devanagari
import {ctx,pages,LOOK,COVER,ready} from './lib.mjs';
for(const s of process.argv[2].split(','))for(const mode of ['long','deva']){const {br,c}=await ctx(s,{locale:mode==='deva'?'hi-IN':'en-IN'});const p=await c.newPage();const agg=new Map();
 const list=pages().filter((u,i)=>!/products/.test(u)||/(moti-crochet|pastel-flower-rakhi-blue|vitthal)/.test(u));
 for(const u of list){await p.goto(u);await ready(p);await p.evaluate((mode)=>{document.querySelectorAll('details:not(.menu)').forEach(d=>d.open=true);const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const l=[];while(n=w.nextNode())if(n.textContent.trim()&&!n.parentElement.closest('script,style'))l.push(n);
  const D='हाताने विणलेली सुंदर राखी आणि भेटवस्तू आमच्याकडे मिळतात प्रत्येकासाठी'.split(' ');let k=0;
  for(const t of l){if(mode==='long'){t.textContent=t.textContent.replace(/[A-Za-z]{3,}/g,x=>x+x.slice(0,Math.ceil(x.length*0.4)))}else t.textContent=t.textContent.replace(/[A-Za-z’']+/g,()=>D[k++%D.length])}},mode);
  await p.waitForTimeout(60);for(const x of [...await p.evaluate(LOOK),...await p.evaluate(COVER)]){const kk=JSON.stringify(x);agg.set(kk,[...(agg.get(kk)||[]),u])}
  if(s==='p320'&&/^\/($|shop\/$|products\/moti-c|contact)/.test(u))await p.screenshot({path:`shots/${mode}-${u.replace(/\//g,'_')}.png`});}
 console.log(`== ${s} ${mode} ${list.length}`);for(const [k,v] of agg)console.log('  ',k,'x'+v.length,v.slice(0,2).join(' '));await br.close();}
