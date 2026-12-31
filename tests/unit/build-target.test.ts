// Which order script a build may talk to (THREATS R-43), and the build ID. Every address here is made up.
import { describe, expect, it } from 'vitest';
import { BuildStop, buildIdOf, orderAddresses, sameScript } from '../../scripts/build-target.mjs';

const at = (id: string) => `https://script.google.com/macros/s/${id}-${'0'.repeat(20)}/exec`; // as long as a real ID must be
const LIVE = at('LIVE-api');
const LIVE_OLD = at('LIVE-webhook');
const TEST = at('TEST-script');
const files = { PUBLIC_API_URL: LIVE, PUBLIC_ORDER_WEBHOOK_URL: LIVE_OLD };
const main = { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' };
const preview = { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'release/launch' };

describe('main on Cloudflare', () => {
  it('production address: used for both carts', () => {
    expect(orderAddresses(main, files)).toMatchObject({ place: 'main', api: LIVE, webhook: LIVE_OLD });
  });

  it('keeps the production address when the preview one is set too, as Cloudflare gives both kinds of build', () => {
    expect(orderAddresses({ ...main, PREVIEW_API_URL: TEST }, files)).toMatchObject({ api: LIVE, webhook: LIVE_OLD });
  });

  it('test address: stops, for either cart', () => {
    for (const name of Object.keys(files)) {
      expect(() => orderAddresses({ ...main, PREVIEW_API_URL: TEST }, { ...files, [name]: TEST })).toThrow(name);
      expect(() => orderAddresses({ ...main, [name]: TEST }, files)).toThrow(name);
    }
  });

  it('no address: stops, for either cart', () => {
    for (const name of Object.keys(files)) {
      expect(() => orderAddresses(main, { ...files, [name]: undefined })).toThrow(name);
      expect(() => orderAddresses(main, { ...files, [name]: ' ' })).toThrow(name);
    }
  });
});

describe('any other branch on Cloudflare', () => {
  const none = { place: 'preview', api: '', webhook: '' };

  it('test address: used for both carts', () => {
    expect(orderAddresses({ ...preview, PREVIEW_API_URL: TEST }, files)).toMatchObject({ place: 'preview', api: TEST, webhook: TEST });
  });

  it('production address, either one and however written: no address at all, and a line that says so', () => {
    for (const url of [LIVE, LIVE_OLD, `${LIVE}/`, `${LIVE}?x=1`, LIVE.replace('/exec', '/dev'), LIVE.replace('/macros', '/a/macros/shop.example'), ` ${LIVE} `, LIVE.toUpperCase()]) {
      const target = orderAddresses({ ...preview, PREVIEW_API_URL: url }, files);
      expect(target).toMatchObject(none);
      expect(target.note).toContain('live order script');
    }
  });

  it('no address: none, and a line that says so', () => {
    expect(orderAddresses(preview, files)).toMatchObject(none);
    expect(orderAddresses(preview, files).note).toContain('PREVIEW_API_URL');
  });

  it('never takes the production address from a build variable', () => {
    expect(orderAddresses({ ...preview, PUBLIC_API_URL: LIVE, PUBLIC_ORDER_WEBHOOK_URL: LIVE }, files)).toMatchObject(none);
  });

  it('nothing to compare it with: none', () => {
    expect(orderAddresses({ ...preview, PREVIEW_API_URL: TEST }, {})).toMatchObject(none);
  });

  it('counts as another branch when the branch is unknown or only looks like main', () => {
    for (const branch of [undefined, '', 'Main', 'main ', 'task/main', 'v2']) {
      expect(orderAddresses({ WORKERS_CI: '1', WORKERS_CI_BRANCH: branch }, files)).toMatchObject(none);
    }
    expect(orderAddresses({ WORKERS_CI_BRANCH: 'v2' }, files)).toMatchObject(none);
  });
});

describe('not on Cloudflare', () => {
  it('as today: the environment first, then the settings files', () => {
    expect(orderAddresses({}, files)).toMatchObject({ place: 'local', api: LIVE, webhook: LIVE_OLD });
    expect(orderAddresses({ PUBLIC_API_URL: TEST, PUBLIC_ORDER_WEBHOOK_URL: '' }, files)).toMatchObject({ api: TEST, webhook: '' });
    expect(orderAddresses({ CI: 'true', PREVIEW_API_URL: TEST }, {})).toMatchObject({ place: 'local', api: '', webhook: '' });
  });
});

describe('the token each build may use', () => {
  const [live, test] = ['FAKE-live-token-000001', 'FAKE-test-token-000001'];
  const tokens = { BUILD_TOKEN: live, PREVIEW_BUILD_TOKEN: test };
  it('never sends the token of the live script to the test script, or the other way round', () => {
    expect(orderAddresses({ ...main, ...tokens }, files).token).toBe(live);
    expect(orderAddresses({ ...preview, ...tokens, PREVIEW_API_URL: TEST }, files).token).toBe(test);
    expect(orderAddresses({ ...preview, BUILD_TOKEN: live, PREVIEW_API_URL: TEST }, files).token).toBe('');
    expect(orderAddresses({ ...preview, ...tokens }, files).token).toBe(''); // no address, nothing to ask
    expect(orderAddresses({ ...main, PREVIEW_BUILD_TOKEN: test }, files).token).toBe('');
    expect(orderAddresses(tokens, files).token).toBe(live);
  });
});

describe('a badly filled variable stops the build, live or preview, and is named', () => {
  it.each([
    ['PREVIEW_API_URL', 'https://script.google.com/macros/s/.../exec'],
    ['PREVIEW_API_URL', 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec'],
    ['PREVIEW_API_URL', 'https://docs.example/spreadsheets/d/abc/edit'],
    ['PREVIEW_API_URL', TEST.replace('https:', 'http:')],
    ['PREVIEW_API_URL', TEST.replace('TEST', 'TE\nST')],
    ['PREVIEW_API_URL', 'nonsense'],
    ['PREVIEW_BUILD_TOKEN', 'x'],
    ['PREVIEW_BUILD_TOKEN', 'FAKE-build-token-00001 '],
    ['BUILD_TOKEN', 'short'],
  ])('%s: %s', (name, value) => {
    for (const place of [main, preview]) {
      const run = () => orderAddresses({ ...place, PREVIEW_API_URL: TEST, [name]: value }, files);
      expect(run).toThrow(BuildStop);
      expect(run).toThrow(new RegExp(`^${name} `));
      expect(run).not.toThrow(value);
    }
  });
});

it('no message holds an address', () => {
  const said: string[] = [];
  for (const place of [main, preview, {}]) {
    for (const PREVIEW_API_URL of [undefined, LIVE, TEST]) {
      for (const given of [files, {}, { ...files, PUBLIC_API_URL: TEST }]) {
        try {
          said.push(orderAddresses({ ...place, PREVIEW_API_URL }, given).note ?? '');
        } catch (error) {
          said.push((error as Error).message);
        }
      }
    }
  }
  expect(said.join('\n')).not.toMatch(/https?:|LIVE-|TEST-script/);
});

it('sameScript', () => {
  expect(sameScript(LIVE, `${LIVE}#x`)).toBe(true);
  expect(sameScript(LIVE, TEST)).toBe(false);
  expect(sameScript('', '')).toBe(false);
  expect(sameScript('https://a.example/exec', 'https://a.example/exec/')).toBe(true);
});

describe('buildIdOf', () => {
  const sha = 'abcdef0123'.repeat(4);
  it('is PUBLIC_BUILD_ID, else the start of the commit, else "dev"', () => {
    expect(buildIdOf({ PUBLIC_BUILD_ID: 'sample-1' }, sha)).toBe('sample-1');
    expect(buildIdOf({ PUBLIC_BUILD_ID: '' }, sha)).toBe(sha.slice(0, 12));
    expect(buildIdOf({}, '')).toBe('dev');
    expect(buildIdOf({}, 'not a commit')).toBe('dev');
  });
  it('refuses an ID the order script would refuse', () => {
    for (const id of ['-x', 'a b', 'x'.repeat(41), '<b>']) expect(() => buildIdOf({ PUBLIC_BUILD_ID: id }, sha)).toThrow('PUBLIC_BUILD_ID');
  });
});
