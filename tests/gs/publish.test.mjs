// PB-2 step 2: Check and Publish. What the owner reads is written out here in words, not taken from the script.
import { describe, expect, test } from 'vitest';
import { EMAIL, PHONE } from '../contracts/load.mjs';
import { during, example, gsSource, MINUTE } from './harness.mjs';
import { approve, BASE, everything, GOOD_REPLY, HOOK, posts, published, setValue, shop, start } from './publish-kit.mjs';

const NOTHING = 'Nothing was sent to the site.';
const lastLog = (s) => s.rows('Log').at(-1);

describe('Check', () => {
  test('all good: it says so, writes only a Log row, and calls nobody', () => {
    const s = approve(shop());
    const before = JSON.stringify(s.sheet('Settings').rows);
    expect(start(s, 'checkBeforePublish')).toMatch(/^No mistakes found\. .*1 review.*Publish/s);
    expect(lastLog(s)).toMatchObject({ action: 'publish.check', code: 'OK', error: '' });
    expect([s.calls, JSON.stringify(s.sheet('Settings').rows), published(s)]).toEqual([[], before, []]);
  });
  test('mistakes: each with its row; a long list is cut and says how many more', () => {
    const s = shop();
    setValue(s, 'giftWrap.fee', 501);
    const one = start(s, 'checkBeforePublish');
    expect(one).toContain('Settings, row 4, giftWrap.fee');
    expect(lastLog(s)).toMatchObject({ code: 'STOPPED', error: 'MISTAKES' });
    for (let i = 0; i < 30; i++) approve(s, { rating: 9 });
    const many = start(s, 'checkBeforePublish');
    expect(many.match(/^- /gm)).toHaveLength(12);
    expect(many).toContain('and 19 more');
  });
  test('it works without any property: Check needs no address', () => {
    expect(start(shop({ props: { DEPLOY_HOOK_TEST: undefined, ENV: undefined, SITE_URL: undefined } }), 'checkBeforePublish')).toMatch(/^No mistakes/);
  });
});

describe('Publish', () => {
  test('one snapshot, then one call, and the window says started, not published', () => {
    const s = approve(shop());
    const text = start(s, 'publishSite', 'YES');
    expect(posts(s)).toHaveLength(1);
    expect(posts(s)[0].url).toBe(HOOK);
    expect(published(s)).toHaveLength(1);
    const [row] = published(s);
    expect(JSON.parse(row.snapshot)).toEqual(BASE);
    expect(row).toMatchObject({ result: 'Sent', version: expect.stringMatching(/^S-260101-[A-HJ-NP-Z2-9]{4}$/) });
    expect(row.time.getTime()).toBe(s.g.now);
    expect(text).toContain('started');
    expect(text).toContain('Is it live?');
    expect(text).not.toMatch(/is live|is published|was published/i);
    expect(lastLog(s)).toMatchObject({ action: 'publish', code: 'OK', error: 'SENT' });
    // The build now gets this version with these settings.
    const reply = s.post(example('site.export', 'settings and reviews').request);
    expect(reply.data).toMatchObject({ settingsVersion: row.version, settings: BASE });
  });
  test('the row is there before the call: the build may ask at once', () => {
    const s = shop();
    let seen;
    s.web.hook = () => { seen = s.ctx.publishedSettings_().version; return { code: 200, body: GOOD_REPLY }; };
    start(s, 'publishSite', 'YES');
    expect(seen).toBe(published(s)[0].version);
    // Saved for other runs before the lock goes: write, flush, unlock.
    const ops = s.g.ops.filter((o) => /^(write Publish log|flush|unlock)/.test(o));
    const last = ops.lastIndexOf('write Publish log', ops.length - 1 - [...ops].reverse().indexOf('write Publish log') - 1);
    expect(ops.slice(last, last + 3)).toEqual(['write Publish log', 'flush', 'unlock']);
  });
  test('the window before it shows what changes since the last publish, in words', () => {
    const s = shop();
    start(s, 'publishSite', 'YES');
    s.g.now += 10 * MINUTE;
    setValue(s, 'shipping.standard', 99);
    setValue(s, 'offers.codes', '[{"code":"DIWALI10","percentOff":10,"minGoods":300}]');
    start(s, 'publishSite', 'NO');
    expect(s.dialogs).toHaveLength(1);
    expect(s.dialogs[0].text).toContain('Delivery charge: ₹99 (was ₹89)');
    expect(s.dialogs[0].text).toMatch(/Codes: DIWALI10 10% off from ₹300 \(was none\)/);
    expect(s.dialogs[0].text).not.toContain('Gift wrap');
    expect([posts(s).length, published(s).length]).toEqual([1, 1]);
  });
  test('No, or the window closed: nothing happens', () => {
    for (const answer of ['NO', null]) {
      const s = shop();
      start(s, 'publishSite', answer);
      expect([s.dialogs.length, s.calls, published(s), s.rows('Log')]).toEqual([1, [], [], []]);
    }
  });
  test('a mistake in Settings or Reviews: named, and nothing is sent or saved', () => {
    const s = approve(shop(), { text: `Call ${PHONE}` });
    setValue(s, 'shipping.freeAbove', 1);
    const text = start(s, 'publishSite', 'YES');
    expect(text).toContain(NOTHING);
    expect(text).toContain('Settings, row 3, shipping.freeAbove');
    expect(text).toContain('Reviews, row 2');
    expect([s.calls, published(s)]).toEqual([[], []]);
  });
  test('R-32: the snapshot is written as text, with the apostrophe in front that keeps Sheets from reading it', () => {
    const s = shop({ settings: { ...BASE, offers: { auto: [{ minGoods: 1, percentOff: 5, label: '=HYPERLINK("x")' }], codes: [] } } });
    const sheet = s.ctx.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Publish log');
    const written = [];
    const real = sheet.appendRow;
    sheet.appendRow = (values) => { written.push(values); return real(values); };
    const book = s.ctx.SpreadsheetApp.getActiveSpreadsheet();
    s.ctx.SpreadsheetApp.getActiveSpreadsheet = () => ({ ...book, getSheetByName: (n) => (n === 'Publish log' ? sheet : book.getSheetByName(n)) });
    start(s, 'publishSite', 'YES');
    expect(written).toHaveLength(1);
    expect(written[0][2]).toMatch(/^'\{.*=HYPERLINK/);
  });
});

describe('not twice in a few minutes', () => {
  test('refused for three minutes, with the time from which it works; then it works', () => {
    const s = shop();
    start(s, 'publishSite', 'YES'); // 12:00 in India
    s.g.now += 2 * MINUTE;
    expect(start(s, 'publishSite', 'YES')).toMatch(/12:03/);
    expect(lastLog(s)).toMatchObject({ code: 'STOPPED', error: 'TOO_SOON' });
    expect(posts(s)).toHaveLength(1);
    s.g.now += MINUTE;
    start(s, 'publishSite', 'YES');
    expect([posts(s).length, published(s).length]).toEqual([2, 2]);
  });
  test('two people at once: the second one is stopped inside the lock', () => {
    const s = shop();
    // While the first window is open, the other person publishes.
    const text = start(s, 'publishSite', () => {
      const mine = s.answers;
      s.answers = ['YES'];
      s.ctx.publishSite();
      s.answers = mine;
      return 'YES';
    });
    expect(posts(s)).toHaveLength(1);
    expect(published(s)).toHaveLength(1);
    expect(text).toMatch(/12:03/);
  });
  test('the first call hangs, meanwhile somebody else publishes, then the first is refused: the site gets the second', () => {
    const s = shop();
    let isFirst = true;
    s.web.hook = () => {
      if (!isFirst) return { code: 200, body: GOOD_REPLY };
      isFirst = false;
      s.g.now += 4 * MINUTE;
      setValue(s, 'giftWrap.fee', 40);
      s.answers = ['YES'];
      s.ctx.publishSite();
      return { code: 404, body: {} };
    };
    start(s, 'publishSite', 'YES');
    expect(published(s).map((r) => r.result)).toEqual(['Not sent', 'Sent']);
    expect(s.ctx.publishedSettings_()).toMatchObject({ version: published(s)[1].version, settings: { giftWrap: { fee: 40 } } });
  });
  test('as before, and the second is refused too: the site keeps what was published before both', () => {
    const s = shop();
    start(s, 'publishSite', 'YES');
    s.g.now += 5 * MINUTE;
    let isFirst = true;
    s.web.hook = () => {
      if (isFirst) {
        isFirst = false;
        s.g.now += 4 * MINUTE;
        s.answers = ['YES'];
        s.ctx.publishSite();
      }
      return { code: 404, body: {} };
    };
    setValue(s, 'giftWrap.fee', 40);
    start(s, 'publishSite', 'YES');
    expect(published(s).map((r) => r.result)).toEqual(['Sent', 'Not sent', 'Not sent']);
    expect(s.ctx.publishedSettings_()).toMatchObject({ version: published(s)[0].version, settings: BASE });
  });
  test('after a publish that was not sent she need not wait', () => {
    const s = shop();
    s.web.hook = { code: 404, body: {} };
    start(s, 'publishSite', 'YES');
    s.web.hook = { code: 200, body: GOOD_REPLY };
    expect(start(s, 'publishSite', 'YES')).toContain('started');
    expect(published(s).map((r) => r.result)).toEqual(['Not sent', 'Sent']);
  });
});

test('a row with a time in the future, typed by hand, does not hold her up for ever', () => {
  const s = shop();
  start(s, 'publishSite', 'YES');
  s.setCell('Publish log', 0, 'time', s.date('2026-02-01T00:00:00Z'));
  s.g.now += 5 * MINUTE;
  expect(start(s, 'publishSite', 'YES')).toContain('has started');
});

describe('Settings changed while the window was open', () => {
  const changes = {
    'another price': (s) => setValue(s, 'shipping.standard', 10),
    'a mistake': (s) => setValue(s, 'shipping.standard', 900),
    'one review more': (s) => approve(s),
    'another review in place of the one she saw': (s) => { s.setCell('Reviews', 0, 'approved', ''); s.setCell('Reviews', 1, 'approved', true); },
    'another text in the review she saw': (s) => s.setCell('Reviews', 0, 'text', 'Another text.'),
  };
  for (const [name, change] of Object.entries(changes)) test(name, () => {
    const s = approve(approve(shop()), { text: 'The other one.', approved: '' });
    const text = start(s, 'publishSite', () => { change(s); return 'YES'; });
    expect(text).toContain(NOTHING);
    expect(posts(s)).toEqual([]);
    expect(s.sheet('Publish log')?.rows.length ?? 0).toBeLessThan(2);
  });
  test('both tabs sorted meanwhile: nothing of it changes, so it goes on', () => {
    const s = approve(approve(shop()), { text: 'The other one.' });
    const text = start(s, 'publishSite', () => {
      for (const { rows } of [s.sheet('Settings'), s.sheet('Reviews')]) rows.push(...rows.splice(1).reverse());
      return 'YES';
    });
    expect(text).toContain('started');
    expect(JSON.parse(published(s)[0].snapshot)).toEqual(BASE);
  });
});

describe('the address', () => {
  const cases = {
    'none': [{ DEPLOY_HOOK_TEST: undefined }, 'NO_ADDRESS', /DEPLOY_HOOK_TEST/],
    'only spaces': [{ DEPLOY_HOOK_TEST: '  ' }, 'NO_ADDRESS', /DEPLOY_HOOK_TEST/],
    'the test project has one named for production': [{ DEPLOY_HOOK_PRODUCTION: HOOK }, 'OTHER_ADDRESS', /DEPLOY_HOOK_PRODUCTION/],
    'the test project has only the one for production': [{ DEPLOY_HOOK_TEST: undefined, DEPLOY_HOOK_PRODUCTION: HOOK }, 'OTHER_ADDRESS', /DEPLOY_HOOK_PRODUCTION/],
    'the live project has one named for the test': [{ ENV: 'production', DEPLOY_HOOK_PRODUCTION: HOOK }, 'OTHER_ADDRESS', /DEPLOY_HOOK_TEST/],
    'no ENV': [{ ENV: undefined }, 'ENV', /ENV/],
    'an unknown ENV': [{ ENV: 'live' }, 'ENV', /ENV/],
    'another site': [{ DEPLOY_HOOK_TEST: 'https://evil.example/deploy_hooks/made-up-0001' }, 'BAD_ADDRESS', /DEPLOY_HOOK_TEST/],
    'a look-alike': [{ DEPLOY_HOOK_TEST: HOOK.replace('cloudflare.com', 'cloudflare.com.evil.example') }, 'BAD_ADDRESS', /DEPLOY_HOOK_TEST/],
    'not https': [{ DEPLOY_HOOK_TEST: HOOK.replace('https', 'http') }, 'BAD_ADDRESS', /DEPLOY_HOOK_TEST/],
  };
  for (const [name, [props, word, says]] of Object.entries(cases)) test(name, () => {
    const s = shop({ props });
    const text = start(s, 'publishSite', 'YES');
    expect(text).toContain(NOTHING);
    expect(text).toMatch(says);
    expect([s.calls, published(s), lastLog(s).error]).toEqual([[], [], word]);
    expect(everything(s)).not.toContain('made-up-0001');
  });
  test('the live project uses its own', () => {
    const s = shop({ props: { ENV: 'production', DEPLOY_HOOK_TEST: undefined, DEPLOY_HOOK_PRODUCTION: ` ${HOOK} ` } });
    s.web.hook = { code: 200, body: { ...GOOD_REPLY, result: { branch: 'main' } } };
    expect(start(s, 'publishSite', 'YES')).toContain('started');
    expect(posts(s)[0].url).toBe(HOOK);
  });
  test('it builds the wrong site: said, and not called started', () => {
    for (const [ENV, branch] of [['test', 'main'], ['production', 'v2']]) {
      const s = shop({ props: { ENV, DEPLOY_HOOK_TEST: undefined, [`DEPLOY_HOOK_${ENV.toUpperCase()}`]: HOOK } });
      s.web.hook = { code: 200, body: { ...GOOD_REPLY, result: { branch } } };
      const text = start(s, 'publishSite', 'YES');
      expect(text).not.toContain('started');
      expect(text).toContain(`DEPLOY_HOOK_${ENV.toUpperCase()}`);
      expect([published(s)[0].result, lastLog(s).error]).toEqual(['Not sent', 'WRONG_SITE']);
    }
  });
});

describe('what Cloudflare answers', () => {
  const quoting = () => { throw new Error(`Address unavailable: ${HOOK}`); };
  const cases = {
    'a build that is still waiting': [{ code: 200, body: { success: true, result: { already_exists: true } } }, 'Sent', 'SENT', /started/],
    'the address is gone': [{ code: 404, body: {} }, 'Not sent', 'REFUSED', /DEPLOY_HOOK_TEST/],
    'too many calls': [{ code: 429, body: {} }, 'Not sent', 'REFUSED', /did not take/],
    'success false': [{ code: 200, body: { success: false } }, 'Not sent', 'REFUSED', /did not take/],
    'no answer, with the address in the error': [quoting, 'Not known', 'NOT_KNOWN', /not known whether/],
    'a fault there': [{ code: 503, body: 'x' }, 'Not known', 'NOT_KNOWN', /not known whether/],
    'another page': [{ code: 200, body: '<html>' }, 'Not known', 'NOT_KNOWN', /not known whether/],
    'an object that says neither yes nor no': [{ code: 200, body: {} }, 'Not known', 'NOT_KNOWN', /not known whether/],
    'null': [{ code: 200, body: 'null' }, 'Not known', 'NOT_KNOWN', /not known whether/],
    'sent somewhere else': [{ code: 302, body: '' }, 'Not known', 'NOT_KNOWN', /not known whether/],
  };
  for (const [name, [answer, result, word, says]] of Object.entries(cases)) test(name, () => {
    const s = shop({ props: { OWNER_EMAIL: 'owner (fake)' } });
    s.web.hook = answer;
    const text = start(s, 'publishSite', 'YES');
    expect(text).toMatch(says);
    if (result !== 'Sent') expect(text).not.toContain('has started');
    expect(posts(s)).toHaveLength(1);
    expect(posts(s)[0].options).toMatchObject({ muteHttpExceptions: true, followRedirects: false });
    expect([published(s).map((r) => r.result), lastLog(s).error]).toEqual([[result], word]);
    expect(everything(s)).not.toContain('made-up-0001'); // R-46
  });
});

describe('faults at Google', () => {
  test('any call of Google can fail: one window, and it is true', () => {
    // Counts the calls of a good run first, then lets each of them fail once.
    const run = (n) => {
      const s = shop();
      let count = 0;
      const fail = () => { if (++count === n) throw new Error(`Service error ${HOOK}`); };
      for (const name of ['read', 'write', 'flush', 'open', 'insert', 'lock', 'unlock', 'format']) s.g.fail[name] = fail;
      start(s, 'publishSite', 'YES');
      return { s, count };
    };
    const { count } = run(0);
    expect(count).toBeGreaterThan(20);
    const seen = new Set();
    for (let n = 1; n <= count; n++) {
      const { s } = run(n);
      const text = s.dialogs.at(-1).text;
      const isSent = posts(s).length === 1;
      seen.add(isSent);
      expect(s.g.locked, `call ${n}`).toBe(false);
      expect(text, `call ${n}`).toMatch(isSent ? /has started/ : /^Nothing was sent to the site\./);
      expect(everything(s)).not.toContain('made-up-0001');
      if (isSent) continue;
      // Not sent: a build that starts now for another reason must not take it, or she was told what is left.
      const taken = (() => { try { return s.ctx.publishedSettings_(); } catch { return null; } })();
      if (taken) expect(text, `call ${n}`).toMatch(/should say "Not sent"/);
      // Her next step works, at the latest after the few minutes.
      s.g.fail = {};
      s.g.now += 3 * MINUTE;
      expect(start(s, 'publishSite', 'YES'), `after call ${n}`).toContain('has started');
      expect(s.ctx.publishedSettings_().version).toBe(published(s).at(-1).version);
    }
    expect([...seen].sort()).toEqual([false, true]);
  });
  test('the Sheet is busy', () => {
    const s = shop();
    s.g.refuseLock = 1;
    expect(start(s, 'publishSite', 'YES')).toMatch(/^Nothing was sent to the site\. .*busy.*Try again/);
    expect(lastLog(s).error).toBe('LOCK');
  });
  test('the result cannot be written: still the truth, and the row does not say Sent', () => {
    const s = shop();
    s.web.hook = () => { s.g.refuseLock = 5; return { code: 200, body: GOOD_REPLY }; };
    expect(start(s, 'publishSite', 'YES')).toContain('has started');
    expect(published(s)[0].result).toBe('Started');
  });
  test('the log is sorted while the call goes out: the result lands in the right row', () => {
    const s = shop();
    start(s, 'publishSite', 'YES');
    s.g.now += 5 * MINUTE;
    s.web.hook = () => { const { rows } = s.sheet('Publish log'); rows.push(...rows.splice(1).reverse()); return { code: 404, body: {} }; };
    start(s, 'publishSite', 'YES');
    expect(published(s).map((r) => r.result)).toEqual(['Not sent', 'Sent']);
  });
  test('she copied the new row while the call went out: neither of the two gets a guess', () => {
    const s = shop();
    s.web.hook = () => { const { rows } = s.sheet('Publish log'); rows.push([...rows[1]]); return { code: 200, body: GOOD_REPLY }; };
    expect(start(s, 'publishSite', 'YES')).toContain('has started');
    expect(published(s).map((r) => r.result)).toEqual(['Started', 'Started']);
  });
  test('the first row of Publish log was changed: refused, and both steps it names work', () => {
    for (const repair of [(s) => { s.sheet('Publish log').rows[0][1] = 'version'; }, (s) => { s.sheet('Publish log').name = 'old log'; }]) {
      const s = shop();
      start(s, 'publishSite', 'YES');
      s.g.now += 5 * MINUTE;
      s.sheet('Publish log').rows[0][1] = 'my version';
      expect(start(s, 'publishSite', 'YES')).toMatch(/first row of the tab Publish log.*[Rr]ename/);
      expect(posts(s)).toHaveLength(1);
      repair(s);
      expect(start(s, 'publishSite', 'YES')).toContain('has started');
    }
  });
  test('Settings is missing or its first row changed', () => {
    const s = shop();
    s.sheet('Settings').rows[0][1] = 'amount';
    for (const item of ['checkBeforePublish', 'publishSite']) expect(start(s, item, 'YES')).toMatch(/A tab is missing, or its first row was changed/);
    expect(s.calls).toEqual([]);
  });
  test('a row of the owner lands below the new one at that moment: that changes nothing', () => {
    const s = shop();
    const done = during(s, 'Publish log.appendRow', 'after', () => s.sheet('Publish log').rows.push(['', 'my own line']));
    expect(start(s, 'publishSite', 'YES')).toContain('has started');
    expect([done.yet, s.ctx.publishedSettings_().version]).toEqual([true, published(s)[0].version]);
  });
  test('the new row is deleted at that moment: the build would not find it, so nothing is sent', () => {
    const s = shop();
    start(s, 'publishSite', 'YES');
    s.g.now += 5 * MINUTE;
    const first = published(s)[0].version;
    const done = during(s, 'Publish log.appendRow', 'after', () => s.sheet('Publish log').rows.pop());
    expect(start(s, 'publishSite', 'YES')).toContain(NOTHING);
    expect([done.yet, posts(s).length, s.ctx.publishedSettings_().version]).toEqual([true, 1, first]);
    expect(start(s, 'publishSite', 'YES')).toContain('has started');
  });
  test('Google fails after the row is there, and "Not sent" cannot be written either: she is told', () => {
    const s = shop();
    const done = during(s, 'Publish log.appendRow', 'after', () => {
      s.g.refuseLock = 1; // for the second lock
      s.g.fail.flush = () => { s.g.fail = {}; throw new Error('Service error'); };
    });
    const text = start(s, 'publishSite', 'YES');
    expect([done.yet, posts(s), published(s)[0].result, lastLog(s).error]).toEqual([true, [], 'Started', 'LEFT']);
    expect(text).toMatch(/^Nothing was sent to the site\. .*row of 12:00.*"Not sent".*Publish again after three minutes/s);
    s.setCell('Publish log', 0, 'result', 'Not sent');
    expect(s.ctx.publishedSettings_()).toBe(null);
    expect(start(s, 'publishSite', 'YES')).toContain('has started');
  });
  test('"Not sent" cannot be written: she is told what to type, and that works', () => {
    const s = shop();
    start(s, 'publishSite', 'YES');
    const first = published(s)[0].version;
    s.g.now += 5 * MINUTE; // 12:05
    s.web.hook = () => { s.g.refuseLock = 1; return { code: 404, body: {} }; };
    const text = start(s, 'publishSite', 'YES');
    expect(text).toMatch(/^Nothing is being published.*row of 12:05.*Publish log.*"Not sent".*result/s);
    s.setCell('Publish log', 1, 'result', 'not sent ');
    expect(s.ctx.publishedSettings_().version).toBe(first);
    // And without it, as the text says, the next build takes the new one.
    s.setCell('Publish log', 1, 'result', 'Started');
    expect(s.ctx.publishedSettings_().version).toBe(published(s)[1].version);
  });
});

test('R-46, R-33: the address is read in one place, and nothing builds a page or keeps an error text', () => {
  const files = ['Publish.gs', 'Live.gs', 'Restore.gs', 'SettingsCheck.gs'].map(gsSource).join('\n');
  expect(files).not.toMatch(/HtmlService|innerHTML|\bconsole\b|Logger|err\.(message|stack)|String\(err/);
  expect(files.match(/DEPLOY_HOOK_/g)).toHaveLength(1);
  expect(files).not.toContain(EMAIL);
});
