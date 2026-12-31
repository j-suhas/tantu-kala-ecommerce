import {ctx,ready} from './lib.mjs';
const P='/products/moti-crochet-bracelet-rakhi-evil-eye-floral/';const say=(...a)=>console.log(...a.map(x=>typeof x==='string'?x:JSON.stringify(x)));
const bag=p=>p.evaluate(()=>localStorage.getItem('tk_cart_v2'));const cnt=p=>p.locator('#cart-count').innerText().catch(()=>'');
for(const s of (process.argv[2]||'p360,iphone').split(',')){const {br,c}=await ctx(s);const p=await c.newPage();p.setDefaultTimeout(5000);const T=async(n,f)=>{try{await f()}catch(e){say(s,'!!',n,String(e).slice(0,200))}};
 // quantity
 await T('qty',async()=>{for(const v of ['0','-3','1e5','2.7','','007','1001','५']){await p.goto(P);await ready(p);await p.evaluate(()=>localStorage.clear());const q=p.locator('#qty');await q.fill('');await q.pressSequentially(v).catch(()=>{});await p.locator('#add-btn').click();await p.waitForTimeout(150);say(s,'qty typed',v,'box',await q.inputValue(),'bag',await bag(p),'toast',await p.locator('#toast').innerText())}});
 // Enter in the quantity box
 await T('enter',async()=>{await p.goto(P);await ready(p);await p.evaluate(()=>localStorage.clear());await p.locator('#qty').fill('4');await p.keyboard.press('Enter');await p.waitForTimeout(200);say(s,'enter in qty: bag',await bag(p),'url',p.url());});
 // change qty then press quickly after a first add
 await T('quick',async()=>{await p.goto(P);await ready(p);await p.evaluate(()=>localStorage.clear());await p.locator('#add-btn').click();await p.locator('#qty-inc').click();await p.locator('#add-btn').click();await p.waitForTimeout(900);say(s,'add 1, plus, add at once: bag',await bag(p));});
 // over the limit
 await T('limit',async()=>{await p.evaluate(()=>localStorage.setItem('tk_cart_v2','[{"slug":"moti-crochet-bracelet-rakhi-evil-eye-floral","qty":1000}]'));await p.goto(P);await ready(p);await p.locator('#add-btn').click();await p.waitForTimeout(150);say(s,'1000 in the cart, add: toast',await p.locator('#toast').innerText(),'count',await cnt(p));});
 // two tabs
 await T('tabs',async()=>{await p.evaluate(()=>localStorage.clear());await p.goto(P);await ready(p);const q=await c.newPage();await q.goto('/products/pearl-shell-rakhi/');await ready(q);await q.locator('#add-btn').click();await p.waitForTimeout(400);say(s,'other tab added: count here',await cnt(p),await p.locator('#cart-link').getAttribute('aria-label'));await p.locator('#add-btn').click();await p.waitForTimeout(200);say(s,'both: bag',await bag(p),'tab2',await cnt(q));await q.close();});
 // back after add
 await T('bf',async()=>{await p.goto('/shop/');await ready(p);await p.locator('.sh-card').first().click();await ready(p);await p.locator('#add-btn').click();await p.goBack();await p.waitForTimeout(400);const a=await cnt(p);await p.goForward();await p.waitForTimeout(900);say(s,'back after add: count on shop',a,'forward: button',await p.locator('#add-btn').innerText(),await p.locator('#add-btn').isEnabled());});
 // shop scroll position after back
 await T('scroll',async()=>{await p.goto('/shop/');await ready(p);const card=p.locator('.sh-card').nth(18);await card.scrollIntoViewIfNeeded();await p.waitForTimeout(300);const y=await p.evaluate(()=>scrollY);await card.click();await ready(p);await p.waitForTimeout(300);await p.goBack();await p.waitForTimeout(700);say(s,'back to list scroll',y,'->',await p.evaluate(()=>scrollY));});
 // menu: turn the device with it open, open menu over page scrolled
 await T('turn',async()=>{await p.goto('/shop/');await ready(p);await p.getByTestId('menu-button').click();await p.setViewportSize({width:844,height:390});await p.waitForTimeout(200);const b=await p.locator('.menu-panel').boundingBox();say(s,'menu after turning',b,'open',await p.locator('details.menu').evaluate(d=>d.open));await p.locator('.menu-panel a').last().click();say(s,'->',p.url());await p.setViewportSize({width:360,height:800});});
 // dimmed chip
 await T('dim',async()=>{await p.goto('/shop/');await ready(p);await p.getByTestId('filter-toggle').click();await p.getByTestId('chip-occasion-diwali').click({force:true});await p.waitForTimeout(200);say(s,'dimmed chip says',await p.locator('.sh-why').innerText(),'in view',await p.locator('.sh-why p').evaluate(e=>{const r=e.getBoundingClientRect();return r.bottom<innerHeight&&r.top>64}));await p.getByTestId('chip-type-rakhis').click();await p.waitForTimeout(200);say(s,'then a choice: message',await p.locator('.sh-why p').innerText(),p.url())});
 // price order visible without re-open; result list below open panel: does she see a change?
 await T('seen',async()=>{await p.goto('/shop/');await ready(p);await p.getByTestId('filter-toggle').click();const y0=await p.locator('[data-shop-grid]').first().evaluate(e=>Math.round(e.getBoundingClientRect().top));say(s,'panel open: first card at y',y0,'of',await p.evaluate(()=>innerHeight));});
 await br.close();}
