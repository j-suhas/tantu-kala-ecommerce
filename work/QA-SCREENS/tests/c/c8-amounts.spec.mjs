// Orders of every kind from the page: the amounts of the page, the UPI link, the Sheet, both parts of the email, the morning email and the status page against sums of our own.
import { test, expect, id, menu, mails, rupees, DAY, HOUR } from './kit.mjs';
import { mine } from './sums.mjs';
import { open, day } from './open-bag.mjs';
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#8377;/g, '₹').replace(/&minus;/g, '-').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/\s+/g, ' ');
const KINDS = [
  ['one piece', [[0, 1]], {}],
  ['just under the offer', [[7, 4]], {}],
  ['offer, with a discounted piece', [[7, 4], [1, 1]], {}],
  ['free delivery', [[12, 6]], {}],
  ['code better than the offer, wrap', [[12, 4]], { code: ' newyear ', wrap: true }],
  ['code for free delivery', [[8, 2]], { code: 'SHIPFREE' }],
  ['a code that begins tomorrow', [[8, 2]], { code: 'JAN10' }],
  ['set and choices, gift, Marathi', [['trial-two-piece-set', 1], ['trial-initials-keyring', 2, { initials: 'अआ', colour: 'Blue' }]], { wrap: true, who: { name: 'सुमन नमुना', address: 'घर क्रमांक १२, नमुना गल्ली, नमुना पेठ', note: 'संध्याकाळी द्या', giftMessage: 'आजीकडून प्रेम ❤️ PAID <b>₹1</b>' } }],
  ['25 pieces', [[0, 12], [2, 13]], {}],
  ['same piece with two choices', [['trial-initials-keyring', 1, { initials: 'A', colour: 'Red' }], ['trial-initials-keyring', 1, { initials: 'B', colour: 'Blue' }]], {}],
];
test('every kind', async ({ page, s, web, context }) => {
  test.setTimeout(170_000);
  const feed = web.feed(); const sums = [];
  for (const [name, bag, more] of KINDS) {
    s.clearCache();
    const tab = await context.newPage(); await tab.goto('/about/'); await tab.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    const lines = bag.map(([i, qty, personalisation]) => ({ slug: typeof i === 'number' ? feed.products[i].slug : i, qty, ...(personalisation && { personalisation }) }));
    s.g.mail.length = 0;
    await open(tab, lines, more);
    const want = mine(feed, lines, { ...more, day: day() }); sums.push(want.total);
    const shown = rupees(await id(tab, 'place-order').innerText());
    await id(tab, 'place-order').click();
    await expect(id(tab, 'pay-app').or(id(tab, 'show-app'))).toBeVisible({ timeout: 15_000 });
    const o = s.rows('Orders').at(-1); const it = s.rows('OrderItems').filter((x) => x.ref === o.ref); const m = mails(s)[0];
    const upi = Number(new URL(await tab.locator('a[href^="upi:"]').first().getAttribute('href')).searchParams.get('am'));
    const sheet = { itemsSubtotal: o.itemsSubtotal, discount: o.discount, delivery: o.delivery, wrapFee: o.wrapFee, total: o.total };
    const inMail = ['Price of the pieces', 'Discount', 'Delivery', 'Gift wrap', 'Total'].map((k) => Number(new RegExp(`^${k}: ₹(\\d+)$`, 'm').exec(m.body)?.[1]));
    const h = text(m.html); const inHtml = ['Price of the pieces', 'Discount', 'Delivery', 'Gift wrap', 'Total'].map((k) => rupees(new RegExp(`${k} -? ?₹([\\d,]+)`).exec(h.slice(h.indexOf('Amounts')))?.[1] ?? 'NaN'));
    const w = [want.itemsSubtotal, want.discount, want.delivery, want.wrapFee, want.total];
    const good = JSON.stringify(sheet) === JSON.stringify(want) && shown === want.total && upi === want.total && String(inMail) === String(w) && String(inHtml) === String(w) && it.reduce((n, x) => n + x.lineTotal, 0) === want.itemsSubtotal;
    console.log(`${good ? 'same' : 'DIFFERENT'} | ${name} | mine ${w} | button ${shown} | upi ${upi} | sheet ${Object.values(sheet)} "${o.offerLabel}" | email ${inMail} | html ${inHtml} | items ${it.map((x) => `${x.qty}x${x.unitPrice}=${x.lineTotal} units ${x.units} ${x.personalisation}`).join('; ')}`);
    if (/Marathi|two choices/.test(name)) console.log(m.subject + '\n' + m.body);
    if (/one piece|free delivery$/.test(name)) { await tab.waitForTimeout(900); await id(tab, 'ive-paid').click(); await tab.waitForTimeout(700); }
    await tab.close();
    expect.soft(good, name).toBe(true);
  }
  s.offset = DAY; s.g.now = Date.now() + s.offset; s.g.mail.length = 0; s.ctx.dailyJob();
  console.log(mails(s).map((m) => m.subject + '\n' + m.body).join('\n=====\n')); console.log('sum of all', sums.reduce((a, b) => a + b, 0));
});
