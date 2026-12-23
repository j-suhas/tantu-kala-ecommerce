import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { checkRedirects, findMissingUrls, formatRedirects } from '../../src/lib/redirects.mjs';
import { redirects as realRedirects } from '../../src/config/redirects.mjs';
import registry from '../../src/data/url-registry.json';

const ok = [
  { from: '/old/', to: '/new/', status: 301 },
  { from: '/products/gone/', to: '/shop/rakhis/', status: 301 },
];

describe('checkRedirects', () => {
  it('accepts a clean list and an empty list', () => {
    expect(checkRedirects(ok)).toEqual([]);
    expect(checkRedirects([])).toEqual([]);
  });
  it('refuses duplicates', () => {
    expect(checkRedirects([...ok, { from: '/old/', to: '/other/', status: 301 }]).join()).toMatch(/duplicate/i);
  });
  it('refuses from equal to to', () => {
    expect(checkRedirects([{ from: '/a/', to: '/a/', status: 301 }]).join()).toMatch(/itself|same/i);
  });
  it('refuses chains', () => {
    const errs = checkRedirects([
      { from: '/a/', to: '/b/', status: 301 },
      { from: '/b/', to: '/c/', status: 301 },
    ]);
    expect(errs.join()).toMatch(/chain/i);
  });
  it('refuses a missing leading slash', () => {
    expect(checkRedirects([{ from: 'old/', to: '/new/', status: 301 }]).join()).toMatch(/slash/i);
    expect(checkRedirects([{ from: '/old/', to: 'new/', status: 301 }]).join()).toMatch(/slash/i);
  });
  it('refuses a status other than 301 and whitespace in paths', () => {
    expect(checkRedirects([{ from: '/a/', to: '/b/', status: 302 }]).join()).toMatch(/301/);
    expect(checkRedirects([{ from: '/a b/', to: '/b/', status: 301 }]).join()).toMatch(/space/i);
  });
});

describe('checkRedirects: Cloudflare special characters', () => {
  it('refuses // starts, and * or : in from', () => {
    expect(checkRedirects([{ from: '//evil.com/', to: '/b/', status: 301 }]).join()).toMatch(/\/\//);
    expect(checkRedirects([{ from: '/a/', to: '//evil.com/', status: 301 }]).join()).toMatch(/\/\//);
    expect(checkRedirects([{ from: '/a/*', to: '/b/', status: 301 }]).join()).toMatch(/wildcard|placeholder/i);
    expect(checkRedirects([{ from: '/a/:id', to: '/b/', status: 301 }]).join()).toMatch(/wildcard|placeholder/i);
  });
});

describe('check-url-registry script', () => {
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ['scripts/check-url-registry.mjs', ...args], { encoding: 'utf8' });
  it('exits 3 with its own message for a missing registry file', () => {
    const r = run('.', 'no-such-registry.json');
    expect(r.status).toBe(3);
    expect(r.stderr).toMatch(/cannot read .*no-such-registry\.json/);
    expect(r.stderr).not.toMatch(/at .*\.mjs:\d+/);
  });
  it('exits 3 for a malformed registry file', () => {
    const r = run('.', 'package.json');
    expect(r.status).toBe(3);
    expect(r.stderr).toMatch(/cannot read .*package\.json/);
  });
});

describe('formatRedirects', () => {
  it('writes Cloudflare format, one rule per line, with a header', () => {
    const out = formatRedirects(ok);
    expect(out).toContain('/old/ /new/ 301\n');
    expect(out).toContain('/products/gone/ /shop/rakhis/ 301\n');
    expect(out.split('\n')[0].startsWith('#')).toBe(true);
    expect(out.endsWith('\n')).toBe(true);
  });
  it('is stable for an empty list', () => {
    expect(formatRedirects([])).toMatch(/^#/);
  });
});

describe('findMissingUrls', () => {
  it('flags registry paths that are neither built nor redirected', () => {
    const built = (p: string) => p === '/a/';
    expect(findMissingUrls(['/a/', '/b/', '/c/'], built, [{ from: '/c/', to: '/a/', status: 301 }])).toEqual(['/b/']);
  });
});

describe('real config and registry', () => {
  it('the committed redirect list is valid', () => {
    expect(checkRedirects(realRedirects)).toEqual([]);
  });
  it('the registry keeps the 31 paths of the first site, no duplicates, all slash-ended or files', () => {
    const paths = registry.urls.map((u) => u.path);
    expect(registry.version).toBe(1);
    const first = registry.urls.filter((u) => u.since === 'v1').map((u) => u.path).sort();
    expect(first).toHaveLength(31);
    // A fingerprint of those 31: swapping one for another path fails too. It never needs an update.
    expect(createHash('sha256').update(first.join('\n')).digest('hex').slice(0, 16)).toBe('2bb24befcef83054');
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) expect(p.startsWith('/') && (p.endsWith('/') || /\.[a-z0-9]+$/.test(p))).toBe(true);
  });
});
