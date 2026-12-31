import { createRequire } from 'node:module';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
export const ROOT='C:/Users/suhas/global-workspace/project-tantu-kala/.claude/worktrees/agent-a46ababb78bb9cc0b';
const req=createRequire(ROOT+'/package.json');
export const pw=req('@playwright/test');
export const { chromium, webkit, devices }=pw;
export const OUT=ROOT+'/work/QA-SCREENS/tests/a-tools';
export const BASE=process.env.BASE||'http://localhost:4571';
export const DIST=process.env.DIST||ROOT+'/uat/site-25';
export function pages(dir=DIST){const o=[];(function w(d,p){for(const f of readdirSync(d)){const s=statSync(d+'/'+f);if(s.isDirectory())w(d+'/'+f,p+f+'/');else if(f==='index.html')o.push(p)}})(dir,'/');return [...o.filter(x=>!/^\/(cart|pay|order-status)\//.test(x)),'/no-such-page/'];}
const px=devices['Pixel 7'], ip=devices['iPhone 14'];
const and=(w,h)=>({b:'chromium',...px,viewport:{width:w,height:h},screen:{width:w,height:h}});
const dt=(w,h,s=1)=>({b:'chromium',viewport:{width:w,height:h},deviceScaleFactor:s});
export const SCREENS={
 p320:and(320,640),p360:and(360,800),iphone:{b:'webkit',...ip,viewport:{width:390,height:844}},p412:and(412,915),land:and(844,390),
 fold673:and(673,841),fold280:and(280,653),tabP:and(820,1180),tabL:and(1180,820),
 ipadP:{b:'webkit',...devices['iPad (gen 7)'],viewport:{width:820,height:1180}},ipadL:{b:'webkit',...devices['iPad (gen 7)'],viewport:{width:1180,height:820}},
 dsite:{b:'chromium',viewport:{width:980,height:1743},deviceScaleFactor:1.1,hasTouch:true},
 half683:dt(683,768),half960:dt(960,1080),d1366:dt(1366,768),z125:dt(1093,614,1.25),z150:dt(911,512,1.5),z200:dt(683,384,2),d1920:dt(1920,1080),d2560:dt(2560,1440),
};
export async function ctx(name,extra={}){const {b,defaultBrowserType,...o}=SCREENS[name];const br=await pw[b].launch();const c=await br.newContext({...o,baseURL:BASE,...extra});return {br,c};}
export const ready=(p)=>p.waitForFunction(()=>!document.querySelector('astro-island[ssr]'),null,{timeout:8000}).catch(()=>{});
export async function scrollAll(p){await p.evaluate(async()=>{const h=document.documentElement;h.style.scrollBehavior='auto';for(let y=0;y<h.scrollHeight;y+=innerHeight*0.8){scrollTo(0,y);await new Promise(r=>setTimeout(r,25))}scrollTo(0,0)});}
// In-page look for faults
export const LOOK=()=>{
 const out=[];const de=document.documentElement;const hid=e=>{const d=e.closest('details:not([open])');return !!d&&!e.closest('summary')};
 const vis=e=>{const r=e.getBoundingClientRect();const c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>0&&!e.closest('.sr-only,.sr')&&!hid(e)};
 const nm=e=>(e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.split(' ')[0]:'')+' "'+(e.textContent||'').trim().replace(/\s+/g,' ').slice(0,40)+'"');
 if(de.scrollWidth>de.clientWidth+0){const w=[...document.querySelectorAll('body *')].filter(e=>vis(e)&&e.getBoundingClientRect().right>de.clientWidth+0.5&&!e.closest('.strip'));out.push(['sideways',de.scrollWidth-de.clientWidth,w.slice(-3).map(nm)]);}
 const ctl=[...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter(vis).filter(e=>!e.matches('.skip-link'));
 for(const e of ctl){const r=e.getBoundingClientRect();if((r.width<43.5||r.height<43.5)&&!e.matches('[tabindex="-1"]'))out.push(['small',Math.round(r.width)+'x'+Math.round(r.height),nm(e)]);
  const name=(e.getAttribute('aria-label')||e.textContent||'').trim()||(e.labels&&e.labels[0]&&e.labels[0].textContent)||[...e.querySelectorAll('img')].map(i=>i.alt).join('');if(!name)out.push(['noname',nm(e),e.outerHTML.slice(0,80)]);}
 // text clipped
 for(const e of document.querySelectorAll('body *')){if(!vis(e)||e.closest('#toast'))continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own)continue;const c=getComputedStyle(e);
  if((e.scrollWidth>e.clientWidth+1&&e.clientWidth>0&&c.display!=='inline')){out.push(['cutx',e.scrollWidth-e.clientWidth,nm(e)])}
  let a=e.parentElement;const r=e.getBoundingClientRect();while(a&&a!==document.body){const ac=getComputedStyle(a);if(ac.overflowX!=='visible'||ac.overflowY!=='visible'){if(!a.matches('.strip')&&!a.closest('.strip')){const ar=a.getBoundingClientRect();if(r.bottom>ar.bottom+1||r.right>ar.right+1){out.push(['cutby',nm(e),nm(a)]);break;}}}a=a.parentElement;}}
 // overlap of text
 const tx=[];const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=tw.nextNode()){if(!n.textContent.trim())continue;const p=n.parentElement;if(!vis(p)||p.closest('script,style,noscript,select,.site-header,#toast,.strip'))continue;const g=document.createRange();g.selectNodeContents(n);for(const r of g.getClientRects())if(r.width>1&&r.height>1)tx.push([r,p,n])}
 for(let i=0;i<tx.length;i++)for(let j=i+1;j<Math.min(tx.length,i+60);j++){if(tx[i][2]===tx[j][2])continue;const a=tx[i][0],b=tx[j][0];const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>2&&h>Math.min(a.height,b.height)*0.45){out.push(['overlap',nm(tx[i][1]),nm(tx[j][1])]);}}
 for(const i of document.images){if(!vis(i))continue;if(i.complete&&!i.naturalWidth)out.push(['brokenimg',i.currentSrc]);if(!i.complete)out.push(['notloaded',i.currentSrc]);if(!i.hasAttribute('alt'))out.push(['noalt',i.src]);
   const r=i.getBoundingClientRect();const need=r.width*devicePixelRatio;if(i.naturalWidth&&i.complete&&need>i.naturalWidth*1.6&&i.naturalWidth>1&&!/images\/home/.test(i.currentSrc))out.push(['blurry',i.currentSrc.split('/').pop(),Math.round(r.width)+'css x'+devicePixelRatio+' from '+i.naturalWidth]);}
 const ids={};document.querySelectorAll('[id]').forEach(e=>ids[e.id]=(ids[e.id]||0)+1);for(const k in ids)if(ids[k]>1)out.push(['dupid',k]);
 for(const e of document.querySelectorAll('[aria-labelledby],[aria-describedby],label[for]'))for(const at of['aria-labelledby','aria-describedby','for'])for(const id of(e.getAttribute(at)||'').split(' ').filter(Boolean))if(!document.getElementById(id))out.push(['deadref',at,id]);
 let last=0;for(const h of document.querySelectorAll('h1,h2,h3,h4')){if(!vis(h))continue;const l=+h.tagName[1];if(l>last+1)out.push(['headings',last+'>'+l,nm(h)]);last=l;}
 const h1=[...document.querySelectorAll('h1')].filter(vis).length;if(h1!==1)out.push(['h1count',h1]);
 const t=document.body.innerText;for(const re of[/undefined/,/\bNaN\b/,/\bnull\b/,/\[object/,/₹\s*(?!\d)/,/&amp;|&nbsp;|&lt;/])if(re.test(t))out.push(['oddtext',String(re),t.match(re).input.slice(Math.max(0,t.match(re).index-30),t.match(re).index+30)]);
 return out;};
// Is each control reachable by a press at its centre?
export const COVER=async()=>{const out=[];document.documentElement.style.scrollBehavior='auto';for(const e of document.querySelectorAll('a[href],button,input,select,summary')){const c=getComputedStyle(e);let r=e.getBoundingClientRect();if(!r.width||!r.height||c.visibility==='hidden'||e.matches('.skip-link')||e.closest('.strip')||(e.closest('details:not([open])')&&!e.closest('summary')))continue;e.scrollIntoView({block:'center'});r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;const h=document.elementFromPoint(x,y);if(!h||!(e.contains(h)||h.contains(e)&&h.tagName!=='BODY'&&h.tagName!=='MAIN'))out.push(['covered',(e.textContent||e.id).trim().slice(0,30),h?h.tagName+'.'+h.className:'nothing',Math.round(x)+','+Math.round(y)]);}scrollTo(0,0);return out;};
export function watch(p,bag){p.on('console',m=>{if(['error','warning'].includes(m.type()))bag.push(['console',m.text().slice(0,160)])});p.on('pageerror',e=>bag.push(['pageerror',String(e).slice(0,160)]));p.on('requestfailed',r=>{if(!/ERR_ABORTED|cancelled/i.test(r.failure()?.errorText||''))bag.push(['reqfail',r.url(),r.failure()?.errorText])});p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/no-such-page'))bag.push(['http'+r.status(),r.url()])});}
export const save=(n,o)=>writeFileSync(OUT+'/'+n,typeof o==='string'?o:JSON.stringify(o,null,1));
