import {ctx,ready,LOOK} from './lib.mjs';
for(const s of ['p320','iphone','d1366']){const {br,c}=await ctx(s);const p=await c.newPage();const see=async t=>{await p.waitForTimeout(150);console.log(s,t,'| err',JSON.stringify(await p.locator('.err:visible').allInnerTexts()),'| focus',await p.evaluate(()=>document.activeElement.name||document.activeElement.id||document.activeElement.tagName),'| bag',await p.evaluate(()=>localStorage.getItem('tk_cart_v2')))};
 await p.goto('/products/trial-piece-14/');await ready(p);await p.waitForTimeout(300);
 await p.locator('#add-btn').click();await see('nothing chosen');await p.screenshot({path:`shots/choice-${s}.png`,scale:'css'});
 await p.locator('[name=initials]').fill('ABCD');await p.locator('#add-btn').click();await see('ABCD');
 for(const t of ['सु','👩‍👧','<b>',' a ','AB']){await p.locator('[name=initials]').fill(t);await p.locator('[name=colour]').selectOption('Red');await p.locator('#add-btn').click();await see(t);await p.waitForTimeout(800)}
 await p.locator('[name=colour]').selectOption('Blue');await p.locator('#add-btn').click();await see('AB blue');
 console.log(JSON.stringify(await p.evaluate(LOOK)));await p.reload();await ready(p);await see('reload keeps: '+await p.locator('[name=initials]').inputValue());
 await p.goto('/products/trial-piece-1/');console.log('no tags crumbs:',(await p.locator('main').innerText()).replace(/\s+/g,' ').slice(0,60),'| related',await p.locator('[data-testid=related] h2').innerText());await p.goto('/shop/');console.log((await p.locator('.sh-price').allInnerTexts()).join(' '));
 await br.close();}
