// Attack on "Erase a customer" (ROB-1, R-57) together with the move of the old shop (MIG-1). The findings are
// in work/ROB-1/tests/data.md, repaired in fix round 2.
import { describe, expect, test } from 'vitest';
import { bringIn, old, OLD, phoneOf, run, shopWith } from './old-kit.mjs';
import { HOUR } from './harness.mjs';
import { asKeeper, unzipped } from './drive-kit.mjs';
import { put } from './owner-kit.mjs';

const DAY = 24 * HOUR;
const WHO = { Name: 'Zibby Vantor', Address: '4 Quarnby Lane', Note: 'mirthle note', Status: 'DELIVERED' };
const PHONE10 = String(phoneOf(1)).slice(2);
const mine = (s) => ['Orders', 'OrderItems', 'Customers'].flatMap((t) => s.rows(t)).map((r) => JSON.stringify(r)).filter((r) => /Zibby|Quarnby|mirthle/i.test(r) || r.includes(PHONE10));
const erase = (s) => run(s, 'eraseCustomer', PHONE10, PHONE10, 'YES');
const dropOldTab = (s) => s.g.sheets.splice(s.g.sheets.findIndex((t) => t.name === OLD), 1);

describe('Major: a customer erased before their old orders are brought in', () => {
  /* The last window has to say the truth: either nothing of them comes in later, or it says that it will. */
  const holds = (s, said) => {
    bringIn(s);
    dropOldTab(s); // guide, step 8
    const isBack = mine(s).length > 0;
    const isWarned = /bring/i.test(said);
    expect({ said, cameBack: isBack && !isWarned }).toEqual({ said, cameBack: false });
  };
  test('only old orders: "all of it is erased now", and bringing in writes name, phone and address', () => {
    const s = asKeeper(shopWith([old(1, WHO)]));
    const said = erase(s);
    expect(said).toMatch(/^Nothing was changed/);
    holds(s, said);
  });
  test('an order of the new shop and old ones: "Erased", and bringing in writes the old ones with all details', () => {
    const s = asKeeper(shopWith([old(1, WHO)]));
    put(s, 'TK-260101-AAAA', { name: WHO.Name, phone: `+91${PHONE10}`, address: WHO.Address, note: WHO.Note, status: 'Delivered' });
    const said = erase(s);
    expect(said).toMatch(/^Erased: 1 order/);
    holds(s, said);
  });
});

test('Major: after the switch the old Sheet still holds everything, and the window after erasing does not say so', () => {
  const s = asKeeper(shopWith([old(1, WHO)]));
  bringIn(s);
  dropOldTab(s);
  const said = erase(s);
  expect(said).toMatch(/^Erased: 1 order/);
  expect(mine(s)).toEqual([]);
  // The guide (step 13) keeps the old Sheet for good. The privacy page: "We delete your personal details from our order records".
  expect(said).toMatch(/old Sheet/i);
});

test('a fresh copy of the old Sheet does not bring an erased person back, and the tab "Old orders" still has them', () => {
  const rows = [old(1, WHO), old(2, { ...WHO, Phone: phoneOf(1), Status: 'NEW' })];
  const s = asKeeper(shopWith(rows));
  bringIn(s);
  dropOldTab(s);
  erase(s);
  const tab = s.addSheet(OLD);
  s.formulas = {};
  tab.rows = [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))];
  const look = run(s, 'tryOldOrders');
  expect(look).toContain('To bring in: 0 orders');
  expect(look).toContain('Already in Orders: 2 orders');
  expect(bringIn(s)).toMatch(/^Finished/);
  expect(mine(s)).toEqual([]);
  // The copy holds them, and only erasing once more while it is there says so.
  expect(run(s, 'eraseCustomer', PHONE10)).toContain(`${OLD}, row 2`);
});

/* Minor: a text of the old shop that could not be split is kept whole in OrderItems, where only the choices are erased. */
test('what the owner typed in "Items" about the customer is erased with the rest', () => {
  const s = asKeeper(shopWith([old(1, { ...WHO, Items: 'two rakhis, one for Zibby, 4 Quarnby Lane' })]));
  bringIn(s);
  dropOldTab(s);
  erase(s);
  expect(mine(s)).toEqual([]);
});

/* Decided in fix round 2: a copy stays as long as no newer good one can be made, and the window says so. */
test('no new backup can be made: the copy with their details stays, and the window did not promise otherwise', () => {
  const s = asKeeper(shopWith([old(1, WHO)]));
  bringIn(s);
  dropOldTab(s);
  run(s, 'backUpNow');
  const said = erase(s);
  s.g.fail['drive create'] = () => { throw new Error('the storage is full'); };
  for (let day = 1; day <= 60; day++) {
    s.g.now += DAY;
    try { s.ctx.backUpWeekly_(); } catch { /* BACKUP_FAILED */ }
  }
  const left = () => s.g.drive.filter((f) => f.bytes && unzipped(f.bytes).some(([, text]) => text.includes('Zibby')));
  expect(left()).toHaveLength(1);
  expect(said).toMatch(/within 8 weeks, as long as the weekly backup works/);
  s.g.fail = {};
  s.ctx.backUpWeekly_(); // it works again
  expect(left()).toEqual([]);
});
