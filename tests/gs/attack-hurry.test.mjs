// Two rounds of my own (MIG-1, ROB-1): an owner in a hurry who presses twice and closes windows, and an owner
// who does the steps of the guide in the wrong order. Also: a bring-in that Google cuts off without a word.
import { describe, expect, test } from 'vitest';
import { bringIn, contents, liveScript, old, OLD, oldTab, phoneOf, run, shopWith } from './old-kit.mjs';
import { asKeeper, probeAll } from './drive-kit.mjs';
import { all, UTR } from './owner-kit.mjs';

const PAID = { Status: 'VERIFIED' };
const many = (n) => Array.from({ length: n }, (_, i) => old(i + 1, i % 3 === 0 ? PAID : {}));
const files = (s) => s.g.drive.filter((f) => f.bytes);
const PHONE10 = String(phoneOf(1)).slice(2);
/** The old script's times are unique for each order only together with the ref; here the counts are enough. */
const counts = (s) => [s.rows('Orders').length, s.rows('OrderItems').length, s.rows('Customers').length, s.rows('Orders').reduce((a, r) => a + r.total, 0)];

describe('in a hurry', () => {
  test('everything twice and every window closed once: nothing twice, nothing lost', () => {
    const s = asKeeper(shopWith(many(60)));
    const before = all(s);
    s.g.answers = [];
    expect(run(s, 'bringInOldOrders')).toContain('Bring in 60 now?'); // closed with the X
    expect(all(s)).toBe(before);
    run(s, 'tryOldOrders');
    run(s, 'tryOldOrders');
    expect(all(s)).toBe(before);
    expect(bringIn(s)).toMatch(/^Finished/);
    const once = contents(s);
    expect(bringIn(s)).toMatch(/^Finished/);
    expect(contents(s)).toEqual(once);
    run(s, 'backUpNow');
    run(s, 'backUpNow'); // in the same minute: two files of one name, both whole
    expect(files(s).map((f) => f.name)).toEqual([files(s)[0].name, files(s)[0].name]);
    expect(run(s, 'eraseCustomer')).toContain('Type their phone');
    expect(run(s, 'eraseCustomer', PHONE10)).toContain('To erase it');
    expect(contents(s)).toEqual(once);
    expect(run(s, 'eraseCustomer', PHONE10, PHONE10, 'YES')).toMatch(/^Erased|Not finished yet/);
    const erased = contents(s);
    expect(run(s, 'eraseCustomer', PHONE10)).toMatch(/^Nothing was changed/);
    expect(contents(s)).toEqual(erased);
    s.g.active = { tab: 'Orders', row: 4 };
    run(s, 'markPaid', UTR);
    expect(run(s, 'markPaid', UTR)).toContain('is already');
    run(s, 'setUpDailyJobs');
    run(s, 'setUpDailyJobs');
    expect(s.g.triggers.filter((t) => t.api.getHandlerFunction() === 'nightlyJob')).toHaveLength(1);
  });

  test('a second "bring in" while the first is between two parts: each order once', () => {
    const s = shopWith(many(70));
    const p = probeAll(s);
    let second = '';
    p.hook = (c) => {
      if (!c.name.endsWith('.releaseLock') || c.when !== 'after') return;
      p.hook = null;
      const dialogs = [...s.g.dialogs];
      second = bringIn(s);
      s.g.dialogs.splice(0, s.g.dialogs.length, ...dialogs);
      s.g.canAsk = true;
    };
    const first = bringIn(s);
    expect(second).toMatch(/^Finished/);
    expect(first).toMatch(/Finished/);
    expect(counts(s)).toEqual([70, 140, 24, 28_000]);
  });

  test('Google cuts the run off before or after any write, then she chooses it again: nothing twice, nothing lost', () => {
    const whole = shopWith(many(70));
    bringIn(whole);
    const want = contents(whole);
    let kills = 0;
    for (let n = 1; n <= 20; n++) {
      for (const when of ['before', 'after']) {
        const s = shopWith(many(70));
        const p = probeAll(s);
        let seen = 0;
        let dead = false;
        p.hook = (c) => {
          if (dead) throw new Error('the run is over');
          if (!c.name.endsWith('.setValues') || c.when !== when || ++seen !== n) return;
          dead = true;
          throw new Error('the run is over');
        };
        try { bringIn(s); } catch { /* Google ends the run */ }
        if (!dead) continue;
        kills++;
        dead = false;
        p.hook = null;
        s.g.locked = false; // Google frees the lock of a run that is over
        expect(bringIn(s), `write ${n} ${when}`).toMatch(/^Finished/);
        expect(contents(s), `write ${n} ${when}`).toEqual(want);
      }
    }
    expect(kills).toBeGreaterThanOrEqual(10); // two parts: items, orders, then customers
  });
});

describe('Erase cut off by Google', () => {
  test('before or after any write: the same phone once more finishes it, with the sums unchanged', () => {
    const rows = [old(1, { ...PAID, Name: 'Zibby Vantor' }), old(2, { ...PAID, Name: 'Zibby Vantor', Phone: phoneOf(1) }), old(3, PAID)];
    const ready = () => {
      const s = asKeeper(shopWith(rows));
      bringIn(s);
      s.g.sheets.splice(s.g.sheets.findIndex((t) => t.name === OLD), 1);
      return s;
    };
    const kept = (s) => JSON.stringify(s.rows('Orders').map((r) => [r.ref, r.total, r.name, r.phone, r.address]).concat(s.rows('Customers').map((c) => [c.phone, c.name, c.netRevenue])));
    const whole = ready();
    run(whole, 'eraseCustomer', PHONE10, PHONE10, 'YES');
    let kills = 0;
    for (let n = 1; n <= 6; n++) {
      for (const when of ['before', 'after']) {
        const s = ready();
        const p = probeAll(s);
        let seen = 0;
        let dead = false;
        p.hook = (c) => {
          if (dead) throw new Error('the run is over');
          if (!c.name.endsWith('.setValues') || c.when !== when || ++seen !== n) return;
          dead = true;
          throw new Error('the run is over');
        };
        try { run(s, 'eraseCustomer', PHONE10, PHONE10, 'YES'); } catch { /* Google ends the run */ }
        if (!dead) continue;
        kills++;
        dead = false;
        p.hook = null;
        s.g.locked = false;
        run(s, 'eraseCustomer', PHONE10, PHONE10, 'YES');
        expect(kept(s), `write ${n} ${when}`).toBe(kept(whole));
      }
    }
    expect(kills).toBeGreaterThanOrEqual(6);
  });
});

describe('the steps in the wrong order', () => {
  test('old orders copied and brought in before "First set-up": nothing is written', () => {
    const s = shopWith([old(1)]);
    s.g.sheets.splice(0, s.g.sheets.length, s.sheet(OLD));
    const before = all(s);
    const said = bringIn(s);
    expect(all(s)).toBe(before);
    process.stdout.write(`\nBRING IN BEFORE SET-UP says: ${said}\n`);
  });

  test('the backup and erasing before the daily jobs: both refuse and say what to do first', () => {
    const s = shopWith([old(1)]);
    for (const item of ['backUpNow', 'eraseCustomer']) expect(run(s, item)).toContain('Then choose Set up the daily jobs first');
    expect(files(s)).toEqual([]);
  });

  test('the live set-up after the old tab was copied in: the tabs are made and the copy is left alone', () => {
    const s = liveScript();
    oldTab(s, [old(1)]);
    const copy = JSON.stringify(s.sheet(OLD).rows);
    expect(run(s, 'makeLiveTabs')).toContain('The tabs are there');
    expect(JSON.stringify(s.sheet(OLD).rows)).toBe(copy);
  });

  /* Minor: Google names a second copy "Copy of Orders" while "Old orders" is still there. */
  test.fails('Minor, fails today: a second copy beside the first one is not passed over in silence', () => {
    const s = shopWith([old(1)]);
    bringIn(s);
    const copy = s.addSheet('Copy of Orders');
    copy.rows = [...s.sheet(OLD).rows, s.sheet(OLD).rows[1].map((v, i) => (i === 1 ? 'TK-0101-0002' : v))];
    expect(bringIn(s)).toMatch(/Copy of Orders/);
  });

  /* Minor: two equal rows were one order. Later only the second says VERIFIED: the payment is not named. */
  test.fails('Minor, fails today: a payment noted in the second of two equal old rows is named', () => {
    const s = shopWith([old(1), old(1)]);
    bringIn(s);
    oldTab(s, [old(1), old(1, PAID)]);
    expect(run(s, 'tryOldOrders')).toContain('- Paid there: row 3');
  });
});
