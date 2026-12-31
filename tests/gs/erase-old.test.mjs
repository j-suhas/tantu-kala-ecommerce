// Erase a customer while the old shop is moved (R-57, MIG-1): the window may not say that all is erased when it is not.
import { describe, expect, test } from 'vitest';
import { bringIn, old, OLD, phoneOf, run, shopWith } from './old-kit.mjs';
import { asKeeper } from './drive-kit.mjs';
import { put } from './owner-kit.mjs';

const TEN = String(phoneOf(1)).slice(2);
const erase = (s) => run(s, 'eraseCustomer', TEN, TEN, 'YES');
const drop = (s) => s.g.sheets.splice(s.g.sheets.findIndex((t) => t.name === OLD), 1);
const DONE = { Status: 'DELIVERED' };
const ALL = /all of it is erased/i;
const FIRST = /bring in first/;
const site = (s, over) => put(s, 'TK-260101-AAAA', { phone: `+91${TEN}`, status: 'Delivered', ...over });

describe('the tab "Old orders" has this phone', () => {
  const other = String(phoneOf(7)).slice(2);
  const spellings = {
    'a number with 91': phoneOf(1), 'ten digits': Number(TEN), '+91 and spaces': `+91 ${TEN.slice(0, 5)} ${TEN.slice(5)}`, 'a 0 in front': `0${TEN}`,
    '0091': `0091${TEN}`, 'a long dash, as a phone keyboard types it': `${TEN.slice(0, 5)}\u2013${TEN.slice(5)}`, 'a word in front': `mob: ${TEN}`, 'two phones in the cell': `${other} / ${TEN}`,
  };
  for (const [name, Phone] of Object.entries(spellings)) {
    test(`typed as ${name}: bring in first, and not "all of it is erased"`, () => {
      const s = asKeeper(shopWith([old(5), old(1, { ...DONE, Phone })]));
      const said = erase(s);
      expect(said).toMatch(/^Nothing was changed/);
      expect(said).not.toMatch(ALL);
      expect(said).toMatch(FIRST);
      expect(said).toContain(`${OLD}, row 3`);
    });
  }
  test('with orders of the new shop: the first window says it too, so that she can stop there', () => {
    const s = asKeeper(shopWith([old(1, DONE)]));
    site(s);
    expect(run(s, 'eraseCustomer', TEN)).toMatch(FIRST);
    expect(erase(s)).toMatch(FIRST);
  });
  test('brought in, erased, and the tab is still there: delete the tab, and no "bring in first" for ever', () => {
    const s = asKeeper(shopWith([old(1, DONE)]));
    bringIn(s);
    expect(run(s, 'eraseCustomer', TEN)).not.toMatch(FIRST);
    for (const said of [erase(s), erase(s)]) {
      expect(said).not.toMatch(FIRST);
      expect(said).not.toMatch(ALL);
      expect(said).toMatch(/delete the tab "Old orders"/i);
    }
  });
  test('a copy under another name counts too', () => {
    const s = asKeeper(shopWith([old(1, DONE)]));
    s.sheet(OLD).name = 'Copy of Orders';
    expect(erase(s)).toMatch(/Copy of Orders[^]*bring in first/);
  });
  test('it breaks off: no "all of it is erased" either', () => {
    const s = asKeeper(shopWith([old(1, DONE)]));
    site(s);
    s.ctx.eraseTab_ = () => { throw new Error('away'); };
    const said = erase(s);
    expect(said).toMatch(/^It is not finished/);
    expect(said).not.toMatch(ALL);
    expect(said).toMatch(FIRST);
  });
});

describe('the old Sheet', () => {
  test('it is named after erasing and when nothing is found, as long as there are old orders', () => {
    const s = asKeeper(shopWith([old(1, DONE), old(2)]));
    bringIn(s);
    drop(s);
    for (const said of [erase(s), erase(s)]) {
      expect(said).toMatch(/The old Sheet[^]*delete the rows with this phone/);
      expect(said).not.toMatch(FIRST);
    }
  });
  test('on the live copy always, on the test copy without old orders never', () => {
    for (const [ENV, is] of [['production', true], ['test', false]]) {
      const s = asKeeper(shopWith([]));
      s.g.props.ENV = ENV;
      drop(s);
      expect(/old Sheet/.test(erase(s)), ENV).toBe(is);
      site(s);
      expect(/old Sheet/.test(erase(s)), ENV).toBe(is);
    }
  });
});

test('old items: only the text that could not be split goes, names of pieces stay', () => {
  const s = asKeeper(shopWith([old(1, DONE), old(2, { ...DONE, Phone: phoneOf(1), Items: 'two rakhis for Zibby' }), old(3, { Items: 'one for a friend' })]));
  bringIn(s);
  erase(s);
  expect(s.rows('OrderItems').map((r) => [r.name, r.lineTotal])).toEqual([['Sample Rakhi Red', 360], ['Sample Keychain', 140], ['', 500], ['one for a friend', 500]]);
  expect(run(s, 'tryOldOrders')).toContain('To bring in: 0 orders');
});
