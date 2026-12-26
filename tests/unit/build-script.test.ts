// R1-VERFIX: `npm run build` is the one command that makes the shipped site. PB-1: it first reads the
// Sheet, and looks at the result last.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { siteEnv } from '../../scripts/build-site.mjs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

describe('npm run build', () => {
  test('pulls, checks content, builds, writes the CSP hashes, checks them, then looks at dist/', () => {
    expect(pkg.scripts.build.split('&&').map((s: string) => s.trim())).toEqual([
      'node scripts/pull-site-data.mjs',
      'node scripts/validate-content.mjs --strict',
      'node scripts/build-site.mjs',
      'node scripts/csp-hashes.mjs',
      'node scripts/check-csp.mjs',
      'node scripts/check-dist.mjs',
    ]);
  });
  test('no step is the forgiving kind that ignores errors', () => {
    expect(pkg.scripts.build).not.toMatch(/\|\||;/);
  });
  test('check:csp exists', () => {
    expect(pkg.scripts['check:csp']).toMatch(/check-csp\.mjs/);
  });
  test('the development server never shows data left from a build', () => {
    expect(pkg.scripts.dev).toBe('node scripts/pull-site-data.mjs --no-sheet && astro dev');
  });
});

describe('what astro build gets', () => {
  const files = { PUBLIC_API_URL: `https://script.google.com/macros/s/LIVE${'0'.repeat(20)}/exec`, PUBLIC_ORDER_WEBHOOK_URL: `https://script.google.com/macros/s/OLD${'0'.repeat(20)}/exec` };
  const commit = 'a'.repeat(40);

  test('a preview without its own address gets empty ones, not the live ones', () => {
    const env = siteEnv({ WORKERS_CI_BRANCH: 'v2', PATH: 'x' }, files, commit);
    expect(env).toEqual({ WORKERS_CI_BRANCH: 'v2', PATH: 'x', PUBLIC_API_URL: '', PUBLIC_ORDER_WEBHOOK_URL: '', PUBLIC_PREVIEW: '1', PUBLIC_PREVIEW_WITHOUT_ORDERS: '1', PUBLIC_BUILD_ID: 'a'.repeat(12), PUBLIC_GIT_SHA: commit });
  });

  test('only a preview without an address may be built without an order script, whatever the settings at Cloudflare say', () => {
    const word = { PUBLIC_PREVIEW_WITHOUT_ORDERS: '1' };
    const own = 'https://script.example/s/TEST_TEST_TEST_TEST_TEST/exec';
    // Empty and not left out: a word in the settings files would count then.
    const live = siteEnv({ ...word, PUBLIC_PREVIEW: '1', WORKERS_CI_BRANCH: 'main' }, files, commit);
    expect(live).toMatchObject({ PUBLIC_PREVIEW: '', PUBLIC_PREVIEW_WITHOUT_ORDERS: '' });
    expect(siteEnv({ ...word, WORKERS_CI_BRANCH: 'v2', PREVIEW_API_URL: own }, files, commit)).toMatchObject({ PUBLIC_PREVIEW: '1', PUBLIC_PREVIEW_WITHOUT_ORDERS: '' });
    expect(siteEnv(word, {}, commit)).toMatchObject({ PUBLIC_PREVIEW: '', PUBLIC_PREVIEW_WITHOUT_ORDERS: '' });
  });

  test('main gets the live ones', () => {
    expect(siteEnv({ WORKERS_CI_BRANCH: 'main' }, files, commit)).toMatchObject(files);
  });

  test('elsewhere the addresses are left alone, and the tokens never go along', () => {
    expect(siteEnv({ BUILD_TOKEN: 'a'.repeat(22), PREVIEW_BUILD_TOKEN: 'b'.repeat(22), PUBLIC_API_URL: 'x' }, files, commit)).toEqual({
      PUBLIC_API_URL: 'x',
      PUBLIC_PREVIEW: '',
      PUBLIC_PREVIEW_WITHOUT_ORDERS: '',
      PUBLIC_BUILD_ID: 'a'.repeat(12),
      PUBLIC_GIT_SHA: commit,
    });
  });

  test('the checks at GitHub get an address on their own computer, and only when there is none', () => {
    const github = { GITHUB_ACTIONS: 'true' };
    expect(siteEnv(github, {}, commit)).toMatchObject({ PUBLIC_API_URL: 'http://localhost:8787/exec' });
    expect(siteEnv(github, files, commit)).not.toHaveProperty('PUBLIC_API_URL');
    expect(siteEnv({ ...github, PUBLIC_API_URL: 'x' }, {}, commit)).toMatchObject({ PUBLIC_API_URL: 'x' });
    // Nowhere else: there the cart stops the build instead of going online without an order script.
    expect(siteEnv({}, {}, commit)).not.toHaveProperty('PUBLIC_API_URL');
    expect(siteEnv({ ...github, WORKERS_CI_BRANCH: 'v2' }, {}, commit)).toMatchObject({ PUBLIC_API_URL: '' });
  });
});
