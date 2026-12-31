// New Year's night. The script has the right time; the phone may have another time zone or a wrong clock.
import { test, expect, id, menu, mails, rupees, DAY, HOUR, india } from './kit.mjs';
import { mine } from './sums.mjs';
import { open, day } from './open-bag.mjs';
const co = async (page) => (await page.locator('#checkout').innerText()).replace(/\n+/g, ' | ');
const MIN = 60_000;
const NIGHT = india('2027-01-01T00:00:00');
/** `phone`: what the clock of the phone says when the script says `real`. */
const PHONES = [['right clock, India', 'Asia/Kolkata', 0], ['right clock, New York', 'America/New_York', 0], ['right clock, Auckland', 'Pacific/Auckland', 0], ['clock 3 h behind', 'Asia/Kolkata', -3 * HOUR], ['clock 3 days behind', 'Asia/Kolkata', -3 * DAY], ['clock 1 day ahead', 'Asia/Kolkata', DAY], ['clock 40 days ahead', 'Asia/Kolkata', 40 * DAY]];
for (const [name, timezoneId, off] of PHONES) test.describe(name, () => {
  test.use({ timezoneId });
  for (const code of ['NEWYEAR', 'JAN10']) test(`cart open over midnight, code ${code}`, async ({ page, s, web }) => {
    const bag = [{ slug: web.feed().products[6].slug, qty: 2 }];
    s.base = NIGHT - 2 * MIN; await page.clock.install({ time: s.base + off });
    await open(page, bag, { code });
    const before = rupees(await id(page, 'place-order').innerText());
    s.base = NIGHT + MIN; await page.clock.fastForward(3 * MIN); await page.waitForTimeout(300);
    const idle = rupees(await id(page, 'place-order').innerText());
    const want = [mine(web.feed(), bag, { code, day: '2026-12-31' }).total, mine(web.feed(), bag, { code, day: '2027-01-01' }).total];
    const steps = [];
    for (let i = 0; i < 4 && !s.rows('Orders').length; i++) {
      await id(page, 'place-order').click(); await page.waitForTimeout(900); await page.clock.runFor(1500); await page.waitForTimeout(600);
      steps.push(`${await id(page, 'place-order').count() ? rupees(await id(page, 'place-order').innerText()) : '-'} ${/Prices were updated.{0,90}/.exec(await co(page))?.[0] ?? ''}`);
    }
    const o = s.rows('Orders')[0];
    console.log(`\n${name} ${code}: mine ${want} | before ${before} | after midnight ${idle} | presses ${steps.join(' >> ')} | order ${o ? `${o.ref} ${o.total} "${o.offerLabel}"` : 'NONE'} | last screen: ${o ? '' : (await co(page)).slice(-900)}`);
    if (o) { expect(o.total).toBe(/clock \d/.test(name) ? (steps.length > 1 ? rupees(steps.at(-2).split(' ')[0]) : idle) : want[1]); // with a wrong clock at least the total she saw
      expect(o.ref).toMatch(/^TK-270101-/); }
    expect.soft(!!o, 'can order').toBe(true);
  });
});
