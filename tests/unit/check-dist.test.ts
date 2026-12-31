// The look into dist/ after the build (THREATS R-43, R-47, R-49). Addresses and tokens are made up.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { distProblems } from '../../scripts/check-dist.mjs';
import { publicContacts } from '../../scripts/ci/check-pii.mjs';
import { EMAIL, load } from '../contracts/load.mjs';

const PAD = '0'.repeat(20); // a real ID is long
const at = (id: string) => `https://script.google.com/macros/s/${id}${PAD}/exec`;
const LIVE = at('LIVE-api');
const OLD = at('LIVE-old');
const TEST = at('TEST-both');
const TOKEN = 'FAKE-build-token-00001';
const files = { PUBLIC_API_URL: LIVE, PUBLIC_ORDER_WEBHOOK_URL: OLD };
const main = { WORKERS_CI_BRANCH: 'main', PREVIEW_API_URL: TEST };
const preview = { WORKERS_CI_BRANCH: 'v2', PREVIEW_API_URL: TEST };
const phone = ['9', '7', '000', '00', '123'].join(''); // not on any list

let dist: string;
beforeEach(() => void (dist = mkdtempSync(join(tmpdir(), 'dist-'))));
afterEach(() => rmSync(dist, { recursive: true, force: true }));
const put = (name: string, text: string | Buffer) => {
  mkdirSync(dirname(join(dist, name)), { recursive: true });
  writeFileSync(join(dist, name), text);
};
const look = (env: object = {}, given: object = files) => distProblems({ dist, env, files: given });

it('a clean site has no problems, with the shop’s own contacts on it', () => {
  put('index.html', `<p>Hello</p><script>const u="${LIVE}",o="${OLD}"</script>`);
  put('_headers', "Content-Security-Policy: connect-src https://script.google.com https://script.googleusercontent.com");
  const [contact] = [...publicContacts()].filter((c: any) => c.startsWith('email|'));
  put('contact/index.html', String(contact).slice(6));
  expect(look(main)).toEqual([]);
  expect(look()).toEqual([]);
});

it('refuses an empty folder: nothing was looked at', () => {
  expect(look()).toHaveLength(1);
});

describe('order addresses', () => {
  it.each([
    ['main with the test script', main, TEST, 1],
    ['main with the live script', main, LIVE, 0],
    ['main with a script nobody knows', main, at('OTHER'), 1],
    ['preview with the live script', preview, LIVE, 1],
    ['preview with the old live script', preview, OLD, 1],
    ['preview with the test script', preview, TEST, 0],
    ['preview without an address, with the test script', { WORKERS_CI_BRANCH: 'v2' }, TEST, 1],
    ['a laptop with its own address', { PUBLIC_API_URL: TEST }, TEST, 0],
    ['a laptop with another address', { PUBLIC_API_URL: TEST, PUBLIC_ORDER_WEBHOOK_URL: '' }, LIVE, 1],
  ])('%s', (_name, env, url, count) => {
    put('_astro/a.js', `fetch("${url}")`);
    expect(look(env)).toHaveLength(count);
    put('_astro/a.js', JSON.stringify({ url }).replaceAll('/', '\\/'));
    expect(look(env)).toHaveLength(count);
  });

  it('finds the wrong script also at another host or in pieces', () => {
    put('a.js', `const id="LIVE-api${PAD}"`);
    expect(look(preview)).toHaveLength(1);
  });
});

it('finds the token in any kind of file, for every token that is set', () => {
  put('img/a.webp', Buffer.concat([Buffer.from([0, 255]), Buffer.from(TOKEN), Buffer.from([254])]));
  expect(look({ BUILD_TOKEN: TOKEN })).toHaveLength(1);
  expect(look({ PREVIEW_BUILD_TOKEN: TOKEN })).toHaveLength(1);
  expect(look()).toEqual([]);
});

it('finds a phone number and an email that are not public contacts', () => {
  put('a/index.html', `<p>${phone}</p>`);
  put('pricing.json', JSON.stringify({ x: EMAIL }));
  const problems = look();
  expect(problems).toHaveLength(2);
  expect(problems.join()).not.toContain(phone);
  expect(problems.join()).not.toContain(EMAIL);
});

it('finds sample data, in any case, unless the build was made for it on a laptop', () => {
  put('a.html', '<a href="/tksampledata-rakhi">');
  expect(look()).toHaveLength(1);
  expect(look({ SITE_DATA_FIXTURE: '1' })).toEqual([]);
  expect(look({ ...main, SITE_DATA_FIXTURE: '1' })).toHaveLength(1);
});

it('never prints an address or a token', () => {
  put('a.html', [LIVE, TEST, TOKEN].join(' '));
  for (const env of [main, preview, {}]) expect(look({ ...env, BUILD_TOKEN: TOKEN }).join()).not.toMatch(/https?:|LIVE-|TEST-both|FAKE-/);
});

it('knows the contract example of a token', () => {
  expect(load('site.export').cases[0].request.payload.buildToken).toBe(TOKEN);
});
