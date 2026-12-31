// L6-1, R-53: the headers of public/_headers, line by line. A change here needs a security review.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rules: Record<string, string[]> = {};
let path = '';
for (const line of readFileSync('public/_headers', 'utf8').split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  if (/^\S/.test(line)) rules[(path = line)] = [];
  else rules[path].push(line.trim());
}
const policy = rules['/*'].find((l) => l.startsWith('Content-Security-Policy: '))!;

describe('the headers of the site', () => {
  it('has a rule for every page, and one for payment links', () => expect(Object.keys(rules)).toEqual(['/*', '/pay/*']));
  it('allows only the hosts we know, and no frame', () =>
    expect(policy.slice('Content-Security-Policy: '.length).split('; ').sort()).toEqual([
      "base-uri 'self'",
      "connect-src 'self' https://script.google.com https://script.googleusercontent.com https://api.postalpincode.in https://cloudflareinsights.com",
      "default-src 'self'",
      "font-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "img-src 'self' data:",
      "object-src 'none'",
      "script-src 'self' https://static.cloudflareinsights.com",
      "style-src 'self' 'unsafe-inline'",
      'upgrade-insecure-requests',
    ]));
  it('keeps the other lines', () =>
    expect(rules['/*'].filter((l) => l !== policy)).toEqual([
      'X-Frame-Options: DENY',
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'Permissions-Policy: geolocation=(), camera=(), microphone=(), payment=()',
      'Strict-Transport-Security: max-age=31536000; includeSubDomains',
    ]));
  it('gives /pay/ one referrer policy only: the one of every page is taken away first', () =>
    expect(rules['/pay/*']).toEqual(['! Referrer-Policy', 'Referrer-Policy: no-referrer']));
});
