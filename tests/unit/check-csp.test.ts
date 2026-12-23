// R2-HARDEN (#77): the last step of `npm run build`. It pins how many different inline scripts the
// site ships and keeps the Content-Security-Policy line short enough for Cloudflare.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
// @ts-expect-error plain .mjs helper
import { EXPECTED_INLINE_HASHES, MAX_CSP_LINE, limitProblems } from '../../scripts/check-csp.mjs';
// @ts-expect-error plain .mjs helper
import { addHashesToHeaders, hashOf } from '../../scripts/csp-hashes.mjs';

const BASE = "/*\n  Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'\n";
/** A headers file whose CSP line is exactly `length` characters. */
const lineOf = (length: number, eol = '\n') => {
  const start = "  Content-Security-Policy: script-src 'self' ";
  return ['/*', start + 'x'.repeat(length - start.length), ''].join(eol);
};

describe('limits', () => {
  test('the pinned numbers', () => {
    expect(EXPECTED_INLINE_HASHES).toBe(1);
    expect(MAX_CSP_LINE).toBe(1900);
  });
  test('the same script on many pages counts once', () => {
    expect(limitProblems(['a', 'a', 'a'], BASE)).toEqual([]);
  });
  test('one inline script more, or none at all, fails and says what to do', () => {
    for (const scripts of [['a', 'b'], []]) {
      const found = limitProblems(scripts, BASE);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(`found ${scripts.length}, expected 1`);
      expect(found[0]).toContain('EXPECTED_INLINE_HASHES in scripts/check-csp.mjs');
    }
  });
  test('a CSP line of 1,900 characters passes, 1,901 fails, whatever the line ending', () => {
    for (const eol of ['\n', '\r\n']) {
      expect(limitProblems(['a'], lineOf(1900, eol))).toEqual([]);
      expect(limitProblems(['a'], lineOf(1901, eol))[0]).toContain('1901 characters');
    }
  });
});

// The count above shows that a script was added, not what is allowed. This is the allowed list itself.
// A new address here means customers' browsers trust it: ask for a security review first.
describe('what the real headers file allows', () => {
  const lines = readFileSync('public/_headers', 'utf8').split(/\r?\n/).filter((l) => /content-security-policy/i.test(l) && !/^\s*#/.test(l));
  const rules = new Map((lines[0] ?? '').replace(/^[^:]*:/, '').split(';').map((r) => r.trim()).filter(Boolean)
    .map((r) => [r.split(/\s+/)[0], r.split(/\s+/).slice(1).join(' ')] as const));

  test('one policy for the whole site', () => expect(lines).toHaveLength(1));
  test('scripts run only from the site and Cloudflare analytics', () => {
    expect(rules.get('default-src')).toBe("'self'");
    expect(rules.get('script-src')).toBe("'self' https://static.cloudflareinsights.com");
    expect(rules.get('object-src')).toBe("'none'");
    expect([...rules.keys()].filter((k) => /^script-src-/.test(k))).toEqual([]);
  });
  test('data goes only to the order script and the pincode lookup', () => {
    expect(rules.get('connect-src')).toBe(
      "'self' https://script.google.com https://script.googleusercontent.com https://api.postalpincode.in",
    );
    expect(rules.get('form-action')).toBe("'self'");
  });
});

describe('check-csp run on a built folder', () => {
  const made: string[] = [];
  afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

  function run(scripts: string[], headers = BASE) {
    const dist = mkdtempSync(join(tmpdir(), 'check-csp-'));
    made.push(dist);
    writeFileSync(join(dist, 'index.html'), scripts.map((s) => `<script>${s}</script>`).join(''));
    writeFileSync(join(dist, '_headers'), addHashesToHeaders(headers, scripts.map(hashOf)));
    return spawnSync(process.execPath, ['scripts/check-csp.mjs', dist], { encoding: 'utf8', timeout: 60000 });
  }

  test('passes with the one expected script', () => {
    const r = run(['var a=1']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('check-csp OK');
  });
  test('fails on a second script even though its hash was added to the headers', () => {
    const r = run(['var a=1', 'var b=2']);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('found 2, expected 1');
  });
  test('fails on a CSP line that is too long', () => {
    const r = run(['var a=1'], lineOf(1900));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('characters');
  });
});
