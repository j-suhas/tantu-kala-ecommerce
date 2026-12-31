// SCRIPT-FIX: what the attack of work/SCRIPT-FIX/findings.md found, F1 to F7 and F10.
import { beforeAll, describe, expect, test } from 'vitest';
import sharp from 'sharp';
import { PHONE } from '../contracts/load.mjs';
import { example, HOUR, readyScript } from './harness.mjs';
import { asKeeper, choose, probeAll, withDrive } from './drive-kit.mjs';
import { at, DAY, ME, put, shop, start, UTR } from './owner-kit.mjs';

const texts = (s) => s.g.dialogs.map((d) => d.text);
const quiet = (work) => { try { work(); return ''; } catch (err) { return err.message; } };

describe('F1: two windows for one off-site order', () => {
  const FIVE = ['', '1 sample rakhi red', 'Sample Customer', PHONE, '1 Sample Street, Pune 411038'];
  test('whenever the second is saved, the first one asks before it saves one more', () => {
    let seen = 0;
    for (let k = 1, calls = Infinity; k <= calls; k += 5) {
      const s = shop();
      const p = probeAll(s);
      let isFirst = false; // was the second one saved while the first was not in the Sheet yet?
      calls = 0;
      p.hook = () => {
        // Before the last OK the first one looks for a twin after this anyway.
        if (++calls !== k || s.g.locked || s.g.answers.length > 1) return;
        const keep = s.g.answers;
        if (s.rows('Orders').length > 0) return;
        isFirst = true;
        s.g.answers = [...FIVE, ''];
        s.ctx.logOffsiteOrder();
        s.g.answers = keep;
      };
      s.g.answers = [...FIVE, '', 'NO'];
      s.ctx.logOffsiteOrder();
      if (!isFirst) continue;
      seen++;
      expect(s.rows('Orders'), `call ${k}`).toHaveLength(1);
      expect(texts(s).filter((t) => /Is this one more order\?/.test(t)), `call ${k}`).toHaveLength(1);
    }
    expect(seen).toBeGreaterThan(10);
  });
  test('Yes saves it as one more, and the question comes once', () => {
    const s = shop();
    const take = s.ctx.inLock_;
    let isFirst = true;
    s.ctx.inLock_ = (...a) => {
      if (isFirst) {
        isFirst = false;
        const keep = s.g.answers;
        s.g.answers = [...FIVE, ''];
        s.ctx.logOffsiteOrder();
        s.g.answers = keep;
        s.g.dialogs.length = 0;
      }
      return take(...a);
    };
    s.g.answers = [...FIVE, '', 'YES'];
    s.ctx.logOffsiteOrder();
    expect(s.g.answers).toEqual([]);
    expect(s.rows('Orders')).toHaveLength(2);
    expect(s.rows('OrderItems')).toHaveLength(2);
    expect(texts(s).filter((t) => /Is this one more order\?/.test(t))).toHaveLength(1);
    expect(texts(s).at(-1)).toMatch(/is saved, ₹269/);
  });
});

test('an order without a reference is a twin too: the window asks, and No saves nothing', () => {
  const s = shop();
  put(s, '', { phone: `+91${PHONE}`, createdAt: at(-HOUR), statusAt: at(-HOUR), itemsSubtotal: 180, discount: 0, delivery: 89, wrapFee: 0, total: 269 });
  const window = (...last) => start(s, 'logOffsiteOrder', null, '', '1 sample rakhi red', 'Sample Customer', PHONE, '1 Sample Street, Pune 411038', '', ...last);
  window('NO');
  const name = /the order without a reference in row 2 of 2026-01-01 11:00, ₹269/i;
  expect(texts(s).find((t) => /Is this one more order\?/.test(t))).toMatch(name);
  expect(texts(s).some((t) => /Nothing was saved\..*it is there as/.test(t) && name.test(t))).toBe(true);
  expect(texts(s).filter((t) => /Is this one more order\?/.test(t))).toHaveLength(1);
  expect(s.rows('Orders')).toHaveLength(1);
  expect(window('YES')).toMatch(/is saved, ₹269/);
  expect(texts(s).filter((t) => /Is this one more order\?/.test(t))).toHaveLength(1);
  expect(s.rows('Orders')).toHaveLength(2);
});

describe('F2: a quote that was cancelled by hand', () => {
  const RQ = 'RQ-260101-AAAA';
  const quoted = () => {
    const s = shop();
    s.seed('Requests', {
      id: RQ, key: 'FAKE-request-key-00001', payloadHash: 'h', type: 'custom', createdAt: at(-HOUR), name: 'Sample Customer', phone: `+91${PHONE}`,
      quantity: 2, description: 'Red doll', cart: '', address: '1 Sample Street', pincode: '411038', city: 'Pune', state: 'Maharashtra', photoCount: 0, status: 'New',
    });
    return s;
  };
  const quote = (s, ...answers) => {
    s.g.active = { tab: 'Requests', row: 2 };
    return start(s, 'quoteRequest', null, ...answers);
  };
  const cancel = (s, n) => s.edit('Orders', n + 2, 'status', [['Cancelled']]);
  const morning = (s) => { s.g.now += DAY; s.ctx.dailyJob(); };

  test('the next morning its request is Declined, and the order stays as it is', () => {
    const s = quoted();
    quote(s, '1500', '89', 'YES');
    cancel(s, 0);
    const [before] = s.rows('Orders');
    morning(s);
    expect(s.rows('Requests')[0].status).toBe('Declined');
    expect(s.rows('Orders')).toEqual([before]);
    expect(quote(s)).toMatch(/Set the request to New/);
    s.setCell('Requests', 0, 'status', 'New');
    expect(quote(s, '1400', '89', 'YES')).toMatch(/is saved, ₹1489/);
  });
  test('it stays Quoted while another order of the same request is open', () => {
    const s = quoted();
    quote(s, '1500', '89', 'YES');
    const [{ ref }] = s.rows('Orders');
    quote(s, '1200', '89', 'YES');
    expect(s.rows('Orders').map((o) => o.status)).toEqual(['Cancelled', 'Placed']);
    s.setCell('Requests', 0, 'orderRef', ref); // a run that broke off before it wrote the new one
    morning(s);
    expect(s.rows('Requests')[0].status).toBe('Quoted');
  });
  test('the customer pays after all: Mark paid makes it Accepted', () => {
    const s = quoted();
    quote(s, '1500', '89', 'YES');
    cancel(s, 0);
    morning(s);
    start(s, 'markPaid', s.rows('Orders')[0].ref, UTR);
    expect([s.rows('Orders')[0].status, s.rows('Requests')[0].status]).toEqual(['Paid', 'Accepted']);
  });
});

describe('F3 and F4: a photo without its whole picture', () => {
  let jpeg, progressive, png;
  beforeAll(async () => {
    const noise = Buffer.from(Array.from({ length: 120 * 80 * 3 }, (_, i) => (i * 7919) % 251));
    const picture = () => sharp(noise, { raw: { width: 120, height: 80, channels: 3 } });
    [jpeg, progressive, png] = await Promise.all([picture().jpeg().toBuffer(), picture().jpeg({ progressive: true }).toBuffer(), picture().png().toBuffer()]);
  });
  const END = Buffer.from([0xff, 0xd9]);
  const sent = (picture) => {
    const s = readyScript();
    const m = example('request.create', 'custom piece with two photos').request;
    const { requestId, uploadTokens } = s.post(m).data;
    const payload = { requestId, uploadToken: uploadTokens[0], index: 0, mime: 'image/jpeg', base64: picture.toString('base64') };
    return { reply: s.post({ v: 1, action: 'request.uploadPhoto', buildId: 'b1', hp: '', payload }), s };
  };
  test('a whole one is taken, and one that breaks off anywhere is not', () => {
    const scan = jpeg.indexOf(Buffer.from([0xff, 0xda]));
    for (const whole of [jpeg, progressive, png]) expect(sent(whole).reply.ok).toBe(true);
    const bad = {
      'one byte short': jpeg.subarray(0, -1),
      'without its end': jpeg.subarray(0, -2),
      half: jpeg.subarray(0, jpeg.length >> 1),
      'before the picture': jpeg.subarray(0, scan),
      'only the start': jpeg.subarray(0, 3),
      'half of a progressive one': progressive.subarray(0, progressive.length >> 1),
      'an end and no picture': Buffer.concat([jpeg.subarray(0, scan), END]),
      'a scan with nothing in it': Buffer.concat([jpeg.subarray(0, scan + 2 + jpeg.readUInt16BE(scan + 2)), END]),
      'a PNG without IDAT': Buffer.concat([png.subarray(0, png.indexOf('IDAT') - 4), png.subarray(png.indexOf('IEND') - 4)]),
    };
    for (const [what, picture] of Object.entries(bad)) {
      const { reply, s } = sent(picture);
      expect(reply.error, what).toMatchObject({ code: 'INVALID_FIELD', field: 'base64', retryable: false });
      expect([s.g.drive, s.rows('Uploads')], what).toEqual([[], []]);
    }
  });
});

describe('F5 and F6: a chart on a sheet of its own', () => {
  const both = () => [false, true].map((hasChart) => {
    const s = asKeeper(withDrive(shop()));
    put(s, ME, { status: 'Placed', phone: `+91${PHONE}` });
    if (hasChart) s.g.sheets.unshift({ name: 'Chart1', rows: [], chart: true });
    return s;
  });
  const same = (work) => {
    const [without, withChart] = both().map(work);
    expect(withChart).toEqual(without);
    return withChart;
  };
  test('Back up now, Erase a customer and Try old orders say the same as without it', () => {
    expect(same((s) => choose(s, 'backUpNow'))).toMatch(/^The backup is made and checked/);
    expect(same((s) => choose(s, 'eraseCustomer', PHONE, PHONE, 'YES'))).toMatch(/^Erased: 1 order/);
    expect(same((s) => choose(s, 'tryOldOrders'))).toMatch(/there is no tab "Old orders" here/);
  });
  test('the morning email goes out, and the night makes its backup', () => {
    const run = (job) => (s) => {
      s.g.now += DAY;
      s.g.props.LAST_BACKUP = '';
      const fault = quiet(() => s.ctx[job]());
      return { fault, mail: s.g.mail.map((m) => m[2]), files: s.g.drive.filter((f) => f.bytes).map((f) => f.name) };
    };
    expect(same(run('dailyJob'))).toMatchObject({ fault: '', mail: [expect.stringContaining(ME)] });
    expect(same(run('nightlyJob'))).toMatchObject({ fault: '', files: [expect.stringMatching(/\.xlsx$/)] });
  });
});

describe('Google gives another type for every tab than the script knows', () => {
  const blind = () => {
    const s = asKeeper(withDrive(shop()));
    put(s, ME, { status: 'Payment claimed', claimedAt: at(-HOUR), phone: `+91${PHONE}` });
    s.ctx.SpreadsheetApp.SheetType.GRID = 'SOMETHING NEW';
    return s;
  };
  const CANNOT = /cannot find the tab Orders/;
  test('Back up now and Erase a customer say so and do nothing', () => {
    const s = blind();
    const before = s.rows('Orders');
    const backup = choose(s, 'backUpNow');
    expect(backup).toMatch(CANNOT);
    expect(backup).toMatch(/^No backup was made/);
    expect(choose(s, 'eraseCustomer', PHONE, PHONE, 'YES')).toMatch(CANNOT);
    expect(s.rows('Orders')).toEqual(before);
    expect(s.g.drive.filter((f) => f.bytes)).toEqual([]);
  });
  test('the morning email goes out with a line about it, the job ends as failed, and the night makes no backup', () => {
    const s = blind();
    s.g.now += DAY;
    s.g.props.LAST_BACKUP = '';
    expect(quiet(() => s.ctx.dailyJob())).toMatch(/ORDERS_NOT_COUNTED/);
    expect(s.g.mail).toHaveLength(1);
    expect(s.g.mail[0][2]).toMatch(CANNOT);
    expect(s.g.mail[0][2]).toMatch(/Payment claimed, not checked yet/);
    expect(quiet(() => s.ctx.nightlyJob())).toMatch(/BACKUP_FAILED/);
    expect(s.g.drive.filter((f) => f.bytes)).toEqual([]);
  });
});

test('F7: an old Code.gs is in the morning email and in Log every day, and the rest of the job is done', () => {
  const s = shop();
  put(s, ME, { status: 'Placed', statusAt: at(-80 * HOUR), createdAt: at(-80 * HOUR) });
  s.ctx.markClaimed_ = () => {};
  for (const n of [1, 2]) {
    s.g.now += DAY;
    expect(quiet(() => s.ctx.dailyJob())).toMatch(/OLD_CODE/);
    expect(s.g.mail).toHaveLength(n);
    expect(s.g.mail[n - 1][2]).toMatch(/old Code\.gs/);
    expect(s.rows('Log').at(-1)).toMatchObject({ action: 'dailyJob', code: 'SERVER', error: 'OLD_CODE' });
  }
  expect(s.rows('Orders')[0].status).toBe('Expired');
  delete s.ctx.markClaimed_;
  s.g.now += DAY;
  s.ctx.dailyJob();
  expect(s.rows('Log').at(-1)).toMatchObject({ action: 'dailyJob', code: 'OK' });
});

test('F10: Mark paid while the customer is erased: the last window says what is left, and a second run takes it', () => {
  const fresh = () => put(asKeeper(withDrive(shop())), ME, { status: 'Placed', phone: `+91${PHONE}` });
  const count = fresh();
  const places = []; // nobody comes in between while the lock is held, so right after each time it is let go
  let total = 0;
  probeAll(count).hook = (x) => { total++; if (x.when === 'after' && x.name.endsWith('releaseLock')) places.push(total); };
  choose(count, 'eraseCustomer', PHONE, PHONE);
  let left = 0;
  for (const k of places) {
    const s = fresh();
    const p = probeAll(s);
    let calls = 0;
    p.hook = () => {
      if (++calls !== k || s.g.locked || s.g.answers.length > 0) return;
      p.hook = null;
      const { active, canAsk } = s.g;
      start(s, 'markPaid', ME, UTR);
      Object.assign(s.g, { active, canAsk });
    };
    const text = choose(s, 'eraseCustomer', PHONE, PHONE);
    if (!s.rows('Customers').some((c) => c.phone !== '') || !/^Erased/.test(text)) continue;
    left++;
    expect(text, `call ${k}`).toMatch(/came in meanwhile and was not erased: a row in Customers/);
    choose(s, 'eraseCustomer', PHONE, PHONE);
    expect(s.rows('Customers').map((c) => [c.phone, c.name])).toEqual([['', '']]);
  }
  expect(left).toBeGreaterThan(0);
});
