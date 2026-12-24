// PB-2 step 3: Is it live? What the site shows, and what the owner is told. R-49.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { MINUTE } from './harness.mjs';
import { BASE, everything, newest, posts, published, setValue, shop, site, start } from './publish-kit.mjs';

const lastLog = (s) => s.rows('Log').at(-1);
/** A shop that published once, `minutes` ago. */
const after = (minutes, s = shop()) => { start(s, 'publishSite', 'YES'); s.g.now += minutes * MINUTE; return s; };
const ask = (s) => start(s, 'isItLive');

describe('it is live', () => {
  test('version, source and prices agree: said with its time, and noted in the row', () => {
    const s = after(5);
    site(s, { version: newest(s).version });
    expect(ask(s)).toMatch(/^Yes\. The TEST site shows what was published on 01-01-2026 12:00\./);
    expect(newest(s).result).toBe('Live');
    expect(lastLog(s)).toMatchObject({ action: 'publish.live', code: 'OK', error: 'LIVE' });
    expect(posts(s)).toHaveLength(1); // looking never publishes
  });
  test('the noting fails: it is live all the same', () => {
    const s = after(5);
    site(s, { version: newest(s).version });
    s.g.refuseLock = 9;
    expect(ask(s)).toMatch(/^Yes\./);
  });
  test('Settings changed after it: said too', () => {
    const s = after(5);
    site(s, { version: newest(s).version });
    setValue(s, 'giftWrap.fee', 40);
    const text = ask(s);
    expect(text).toMatch(/^Yes\./);
    expect(text).toMatch(/not published yet: Gift wrap\..*Publish/s);
  });
  test('a publish without a clear answer that did arrive', () => {
    const s = shop();
    s.web.hook = { code: 502, body: '' };
    after(5, s);
    site(s, { version: newest(s).version });
    expect(ask(s)).toMatch(/^Yes\./);
  });
});

describe('never called live when it is not', () => {
  const not = (text) => expect(text).not.toMatch(/^Yes/);
  test('the version is right and the prices are others: somebody changed the row in the log', () => {
    const s = after(5);
    site(s, { version: newest(s).version, settings: { ...BASE, shipping: { standard: 10, freeAbove: 599 } } });
    const text = ask(s);
    not(text);
    expect(text).toMatch(/Delivery charge: ₹10.*₹89.*Publish/s);
    expect([newest(s).result, lastLog(s).error]).toEqual(['Sent', 'OTHER_SETTINGS']);
  });
  test('the site was built without the Sheet: default prices, no reviews (R-49)', () => {
    const s = after(5);
    site(s, { version: 'committed', source: 'fallback' });
    const text = ask(s);
    not(text);
    expect(text).toMatch(/without this Sheet.*no reviews.*Publish/s);
    expect(lastLog(s).error).toBe('FALLBACK');
  });
  test('the site is not connected to the Sheet: publishing again does not help, Suhas does', () => {
    const s = after(5);
    site(s, { version: 'committed', source: 'defaults' });
    const text = ask(s);
    not(text);
    expect(text).toMatch(/not connected.*Suhas.*BUILD_TOKEN/s);
  });
  test('made-up data online: tell Suhas at once', () => {
    const s = after(5);
    site(s, { version: 'sample-settings-1', source: 'sample' });
    const text = ask(s);
    not(text);
    expect(text).toMatch(/made-up.*Suhas.*now/s);
    expect(lastLog(s).error).toBe('SAMPLE');
  });
  test('still the version before: first wait, later it failed; each with a step', () => {
    const s = after(20);
    const first = newest(s).version;
    setValue(s, 'giftWrap.fee', 40);
    after(4, s);
    site(s, { version: first });
    let text = ask(s);
    not(text);
    expect(text).toMatch(/^Not yet\..*01-01-2026 12:00.*12:20 is still being built.*again after 12:30/s);
    s.g.now += 7 * MINUTE;
    text = ask(s);
    not(text);
    expect(text).toMatch(/^No\..*01-01-2026 12:00.*11 minutes.*Check.*Publish/s);
    expect(lastLog(s).error).toBe('NOT_ARRIVED');
    expect(published(s).map((r) => r.result)).toEqual(['Sent', 'Sent']);
  });
  test('a time typed by hand, ahead or no time: no number of minutes, and still a step', () => {
    for (const time of [(s) => s.date('2026-02-01T00:00:00Z'), () => 'yesterday']) {
      const s = after(20);
      site(s, { version: 'S-250101-ZZZZ' });
      s.setCell('Publish log', 0, 'time', time(s));
      const text = ask(s);
      expect(text).toMatch(/^No\..*did not arrive, so.*Publish/s);
    }
  });
  test('the last publish was not sent: the site keeps the one before', () => {
    const s = after(20);
    site(s, { version: newest(s).version });
    s.web.hook = { code: 404, body: {} };
    after(1, s);
    const text = ask(s);
    not(text);
    expect(text).toMatch(/01-01-2026 12:20 was not sent.*01-01-2026 12:00.*Publish/s);
  });
  test('nothing published yet, with and without a tab', () => {
    for (const [version, source] of [['committed', 'fallback'], ['x1', 'sheet']]) {
      const s = shop();
      if (source === 'sheet') s.g.sheets.splice(s.g.sheets.indexOf(s.sheet('Publish log')), 1);
      site(s, { version, source });
      const text = ask(s);
      not(text);
      expect(text).toMatch(/Nothing was published from this Sheet yet.*Publish/s);
      expect(s.rows('Publish log')).toEqual([]);
    }
  });
  test('only publishes that were not sent: as if there was none', () => {
    const s = shop();
    s.web.hook = { code: 404, body: {} };
    after(1, s);
    site(s, { version: 'committed', source: 'fallback' });
    expect(ask(s)).toMatch(/^Nothing was published from this Sheet yet.*Publish/s);
  });
  test('a version this Sheet does not know: another Sheet, or a deleted row', () => {
    const s = after(20);
    site(s, { version: 'S-250101-ZZZZ' });
    const text = ask(s);
    not(text);
    expect(text).toMatch(/does not know.*Publish.*Suhas.*SITE_URL/s);
  });
  test('the site changes at that moment: two builds answered', () => {
    const s = after(5);
    site(s, { version: newest(s).version, priceBuildId: 'b2' });
    const text = ask(s);
    not(text);
    expect(text).toMatch(/at this moment.*again in a minute/s);
  });
  test('the Publish log was sorted, newest first: the newest still counts', () => {
    const s = after(20);
    after(5, s);
    const { version } = newest(s);
    const { rows } = s.sheet('Publish log');
    rows.push(...rows.splice(1).reverse());
    expect(s.ctx.publishedSettings_().version).toBe(version);
    site(s, { version });
    expect(ask(s)).toMatch(/^Yes\..*12:20/s);
  });
  test('R-48: somebody changed the snapshot, and the site shows just that: never Yes', () => {
    const edited = { ...BASE, shipping: { standard: 10, freeAbove: 599 } };
    for (const snapshot of ['oops', JSON.stringify(edited)]) {
      const s = after(5);
      s.setCell('Publish log', 0, 'snapshot', snapshot);
      site(s, { version: newest(s).version, settings: edited });
      const text = ask(s);
      not(text);
      expect(text).toMatch(/^It cannot be said\..*was changed.*Settings.*Publish/s);
      expect([newest(s).result, lastLog(s).error]).toEqual(['Sent', 'PUBLISH_LOG']);
      expect(start(s, 'publishSite', 'YES')).toContain('has started');
      site(s, { version: newest(s).version });
      expect(ask(s)).toMatch(/^Yes\./);
    }
  });
  test('the time of the last publish became text and the site shows the older one: No', () => {
    const s = after(20);
    const first = newest(s).version;
    after(20, s);
    s.setCell('Publish log', 1, 'time', 'yesterday');
    site(s, { version: first });
    const text = ask(s);
    expect(text).toMatch(/^No\..*did not arrive.*Publish/s);
  });
});

describe('the build that is online is older than the last publish', () => {
  // Before the first published build the site always has one of these. That is no fault of the Sheet.
  for (const source of ['fallback', 'defaults']) {
    test(`${source}, one minute after the first publish, and ten minutes after it`, () => {
      const s = shop();
      const builtAt = s.g.now - 60 * MINUTE;
      after(1, s);
      site(s, { version: 'committed', source, builtAt });
      let text = ask(s);
      expect(text).toMatch(/^Not yet\. .*default prices and no reviews.*12:00 is still being built.*again after 12:10/s);
      expect(text).not.toMatch(/did not answer|BUILD_TOKEN|choose Publish/i);
      expect(lastLog(s).error).toBe('NOT_YET');
      s.g.now += 9 * MINUTE;
      text = ask(s);
      expect(text).toMatch(/^No\. .*did not arrive in 10 minutes.*Check.*Publish/s);
      expect(text).not.toMatch(/did not answer|BUILD_TOKEN/);
      expect([newest(s).result, posts(s).length]).toEqual(['Sent', 1]);
    });
  }
  test('made-up data: Suhas at once, however old the build is', () => {
    const s = shop();
    const builtAt = s.g.now - 60 * MINUTE;
    after(1, s);
    site(s, { version: 'sample-settings-1', source: 'sample', builtAt });
    expect(ask(s)).toMatch(/made-up.*Suhas now/s);
  });
  test('right version and prices, but not from the Sheet: no Yes', () => {
    const s = after(5);
    site(s, { version: newest(s).version, source: 'fallback', builtAt: s.g.now - 60 * MINUTE });
    expect(ask(s)).toMatch(/^Not yet\./);
  });
  test('sheet, with the version before', () => {
    const s = after(20);
    const { version } = newest(s);
    const builtAt = s.g.now - 15 * MINUTE;
    after(1, s);
    site(s, { version, builtAt });
    expect(ask(s)).toMatch(/^Not yet\. .*shows the publish of 01-01-2026 12:00.*again after 12:30/s);
  });
  test('a build that was running already when she published ends just after it: not the one she waits for', () => {
    const s = after(2);
    site(s, { version: 'committed', source: 'fallback', builtAt: s.g.now - MINUTE });
    expect(ask(s)).toMatch(/^Not yet\./);
    s.g.now += 10 * MINUTE; // still that one: then the Sheet really gave nothing to the last build
    expect(ask(s)).toMatch(/^No\. .*Publish/s);
  });
  test('without a clear answer nobody says that it is being built', () => {
    for (const result of ['Not known', 'Started']) {
      const s = after(1);
      s.setCell('Publish log', 0, 'result', result);
      site(s, { version: 'committed', source: 'fallback', builtAt: s.g.now - 60 * MINUTE });
      let text = ask(s);
      expect(text).toMatch(/^Not yet\. .*not known whether the publish of 01-01-2026 12:00 started.*again after 12:10/s);
      expect(text).not.toContain('being built');
      s.g.now += 9 * MINUTE;
      text = ask(s);
      expect(text).toMatch(/^No\. .*not known whether the publish of 01-01-2026 12:00 started.*nothing of it arrived in 10 minutes.*Publish/s);
      expect(text).not.toMatch(/being built|build probably failed/);
    }
  });
  test('the very first time, before any publish, whatever the site is or says: publish', () => {
    const sites = [
      (s) => site(s, { version: 'committed', source: 'fallback' }),
      (s) => site(s, { version: 'committed', source: 'defaults' }),
      (s) => site(s, { version: 'S-250101-ZZZZ' }),
      (s) => { s.web.site = { code: 404, body: 'the old shop has no such page' }; },
      (s) => { s.web.site = () => { throw new Error('away'); }; },
    ];
    for (const put of sites) {
      const s = shop();
      put(s);
      const text = ask(s);
      expect(text).toMatch(/^Nothing was published from this Sheet yet.*Choose Publish/s);
      expect(text).not.toMatch(/BUILD_TOKEN|SITE_URL|did not answer/);
    }
    const s = shop();
    site(s, { version: 'sample-settings-1', source: 'sample' });
    expect(ask(s)).toMatch(/made-up.*Suhas now/s);
  });
});

test('one waiting time: Publish, Is it live? and the README all say ten minutes', () => {
  const s = shop();
  expect(start(s, 'publishSite', 'YES')).toMatch(/Is it live\? in ten minutes/);
  const t = shop();
  t.web.hook = { code: 502, body: '' };
  expect(start(t, 'publishSite', 'YES')).toMatch(/Is it live\? in ten minutes/);
  const readme = readFileSync('apps-script/README.md', 'utf8').split('## Publish: from the Sheet to the site')[1];
  expect(readme).toMatch(/ten minutes/);
  expect(readme).not.toMatch(/five minutes/);
});

describe('the site or Google does not answer', () => {
  const answers = {
    'away': () => { throw new Error('DNS error: https://shop.example'); },
    'a fault': { code: 500, body: 'x' },
    'no such page': { code: 404, body: 'x' },
    'another page': { code: 200, body: '<html>' },
    'null': { code: 200, body: 'null' },
    'other fields': { code: 200, body: { settingsVersion: '=1+1', source: 'sheet', buildId: 'b1' } },
    'no time of the build': { code: 200, body: { settingsVersion: 'v1', source: 'sheet', buildId: 'b1', builtAt: 'soon' } },
    'an unknown source': { code: 200, body: { settingsVersion: 'v1', source: '<b>x</b>', buildId: 'b1' } },
  };
  for (const [name, answer] of Object.entries(answers)) test(name, () => {
    const s = after(5);
    s.web.site = answer;
    const before = JSON.stringify(published(s));
    const text = ask(s);
    expect(text).toMatch(/^It could not be seen/);
    expect(text).toMatch(/again/);
    expect([JSON.stringify(published(s)), lastLog(s).code]).toEqual([before, 'STOPPED']);
    expect(everything(s)).not.toMatch(/=1\+1|<b>|DNS/);
  });
  test('the prices do not answer', () => {
    const s = after(5);
    for (const prices of [{ code: 500, body: '' }, { code: 200, body: 'null' }, { code: 200, body: { buildId: 'b1' } }]) {
      site(s, { version: newest(s).version, prices });
      expect(ask(s)).toMatch(/^It could not be seen/);
      expect(newest(s).result).toBe('Sent');
    }
  });
  test('SITE_URL is missing: said, with who repairs it', () => {
    const s = after(5);
    s.g.props.SITE_URL = '';
    expect(ask(s)).toMatch(/SITE_URL.*Suhas/s);
    expect(lastLog(s).error).toBe('SITE_URL');
  });
  test('each call of Google that fails once gives one window, never a wrong Yes', () => {
    for (let n = 1, more = true; more; n++) {
      const s = after(5);
      // The right version with a price nobody published: one step left out, and it would say Yes.
      site(s, { version: newest(s).version, settings: { ...BASE, shipping: { standard: 10, freeAbove: 599 } } });
      let count = 0;
      const fail = () => { if (++count === n) throw new Error('Service error'); };
      for (const name of ['read', 'write', 'flush', 'open', 'lock']) s.g.fail[name] = fail;
      const text = ask(s);
      expect(s.dialogs).toHaveLength(1);
      expect(text).not.toMatch(/^Yes/);
      more = count >= n;
    }
  });
});
