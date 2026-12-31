// Reads every built page: links, anchors, prices in the page = card = JSON-LD = og, titles, descriptions, counts
import {pages,DIST,ROOT} from './lib.mjs';import {readFileSync,existsSync} from 'node:fs';import {createRequire} from 'node:module';const sharp=createRequire(ROOT+'/package.json')('sharp');
const htm=u=>readFileSync(DIST+(u==='/no-such-page/'?'/404.html':u+'index.html'),'utf8');const all=[...pages(),'/cart/'];const txt=h=>h.replace(/<(script|style)[\s\S]*?<\/\1>/g,'').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
const bad=[];const ext=new Map();const T=new Map(),D=new Map();const price={};const cards={};
for(const u of all){const h=htm(u);const base=u;
 for(const m of h.matchAll(/<(a|link|img|source|script)\b[^>]*?\s(href|src|srcset)="([^"]*)"/g)){for(let l of (m[2]==='srcset'?m[3].split(',').map(x=>x.trim().split(' ')[0]):[m[3]])){l=l.replace(/&amp;/g,'&');if(/^(https?:|mailto:|tel:)/.test(l)){if(m[1]==='a')ext.set(l,(ext.get(l)||0)+1);else if(!l.startsWith('http://localhost:4571'))bad.push([u,'outside file',l]);continue}
   const x=new URL(l,'http://x'+base);const f=DIST+decodeURI(x.pathname);const file=x.pathname.endsWith('/')?f+'index.html':f;if(!existsSync(file)){bad.push([u,'dead',l]);continue}
   if(m[1]==='a'&&!x.pathname.endsWith('/'))bad.push([u,'no slash',l]);if(x.hash&&m[1]==='a'){const t=readFileSync(file,'utf8');if(!t.includes(`id="${x.hash.slice(1)}"`))bad.push([u,'dead anchor',l])}}}
 const t=h.match(/<title>(.*?)<\/title>/)[1],d=h.match(/name="description" content="([^"]*)"/)?.[1]||'';T.set(t,[...(T.get(t)||[]),u]);D.set(d,[...(D.get(d)||[]),u]);if(t.length>70)bad.push([u,'title '+t.length]);if(!d)bad.push([u,'no description']);
 if(!/lang="en/.test(h))bad.push([u,'lang']);
 for(const m of h.matchAll(/<li class="sh-item"[^>]*data-slug="([^"]*)"[\s\S]*?<\/li>/g)){const p=(txt(m[0]).match(/₹([\d,]+)/)||[])[1];(cards[m[1]]||=new Set()).add(p)}
 const pm=u.match(/^\/products\/(.*)\/$/);if(pm){const now=(h.match(/class="now"[^>]*>([^<]*)/)||[])[1]?.replace(/[₹,]/g,'');const was=(txt(h.match(/class="was"[\s\S]*?<\/span>[^<]*<\/span>/)?.[0]||'').match(/₹([\d,]+)/)||[])[1];const off=(h.match(/class="off"[^>]*>(\d+)/)||[])[1];const ld=[...h.matchAll(/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(m=>[].concat(JSON.parse(m[1])));const pr=ld.find(x=>x['@type']==='Product');const og=(h.match(/og:price:amount" content="(\d+)/)||[])[1];price[pm[1]]={now,was,off};
   if(String(pr?.offers.price)!==String(now)||og!==now)bad.push([u,'price differs',now,pr?.offers.price,og]);if(now&&Math.abs(was*(1-off/100)-now)>1)bad.push([u,'discount sum',was,off,now]);
   const ogi=h.match(/og:image" content="([^"]*)/)[1];const mi=await sharp(DIST+new URL(ogi).pathname).metadata();if(mi.width!==1200||mi.height!==630)bad.push([u,'og size',mi.width,mi.height]);}
}
for(const s in cards)if([...cards[s]].join()!==String(price[s]?.now))bad.push(['card price',s,[...cards[s]],price[s]]);
const pj=JSON.parse(readFileSync(DIST+'/pricing.json','utf8'));console.log('pricing.json',JSON.stringify(pj).slice(0,300));
for(const [t,v] of T)if(v.length>1)bad.push(['same title',t,v.length]);for(const [t,v] of D)if(v.length>1)bad.push(['same description',t.slice(0,60),v]);
console.log(bad.map(x=>JSON.stringify(x)).join('\n')||'nothing bad');console.log([...ext].map(x=>x.join('  x')).map(decodeURIComponent).filter((x,i)=>i<14||!/small change|order /.test(x)).join('\n'));console.log('pages',all.length,'cards',Object.keys(cards).length);
