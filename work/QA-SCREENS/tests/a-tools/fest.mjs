import {ctx,ready} from './lib.mjs';const D=864e5,now=Date.now();
for(const s of ['p360','iphone'])for(const [n,off] of [['now',0],['last hours',2*D-3*36e5],['last minutes',2*D-6e5],['just closed',2*D+6e4],['over',8*D+6e4],['clock 1 year back',-365*D],['clock 1970',-now+1e6]]){const {br,c}=await ctx(s);const p=await c.newPage();await p.clock.install({time:now+off});await p.goto('/occasions/diwali/');await p.waitForTimeout(500);const t=l=>p.locator(l).evaluateAll(e=>e.filter(x=>x.offsetParent).map(x=>x.innerText.replace(/\s+/g,' ')).join(' | '));
 console.log(s,n,'| LINE',await t('.fest-announce'),'| BAND',await t('.fest-band'),'| H1',await p.locator('h1').innerText());
 if(s==='p360')await p.screenshot({path:`shots/fest-${n.replace(/ /g,'-')}.png`,scale:'css'});
 if(n==='last minutes'){await p.clock.runFor(11*6e4);await p.waitForTimeout(100);console.log('   open tab after the end of ordering | LINE',await t('.fest-announce'),'| BAND',await t('.fest-band'))}
 await br.close();}
