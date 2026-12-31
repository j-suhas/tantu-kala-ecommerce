import {ctx} from './lib.mjs';
for(const s of ['p360','iphone']){const {br,c}=await ctx(s,{baseURL:'http://localhost:4599'});
 for(const u of ['/shop/rakhis','/shop','/occasions/raksha-bandhan?utm_source=ig','/shop/rakhis/index.html','/shop/%72akhis/','/shop//rakhis/','//shop/rakhis/','/shop/rakhis/#main','/Shop/Rakhis/']){const p=await c.newPage();let n=0;p.on('load',()=>n++);await p.goto(u.startsWith('//')?'http://localhost:4599'+u:u).catch(e=>console.log('goto',String(e).slice(0,80)));await p.waitForTimeout(1500);
 console.log(s,u,'loads',n,p.url(),await p.evaluate(()=>[performance.getEntriesByType('navigation')[0]?.name,document.querySelector('h1')?.textContent,!!document.querySelector('astro-island[ssr]')]));await p.close();}await br.close();}
