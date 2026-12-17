// SD-1 breaker: claims (h)-(l) against scripts/ci/check-pii.mjs, using an injected reader only
// (no real files are read). Closed by task S-14 (the old it.fails marks are gone).
// All values are synthetic and built at runtime.
import { describe, expect, it } from 'vitest';
import { KNOWN_FINDING_HASHES, hashValue, scanFiles } from '../scripts/ci/check-pii.mjs';

const scan = (name, text) => scanFiles([name], () => text);
const fails = (name, text) => expect(scan(name, text).failing.length).toBeGreaterThan(0);

const phone = ['98765', '43210'].join('');
const spaced = (sep) => ['98765', '43210'].join(sep);
const run = ['Ab3dE5gH7j', 'K9mN1pQ3sT', '5vW7yZ9bC1', 'eF3hJ5kL7n']; // 4 x 10 mixed chars

describe('SD-1 (h): known-file exemption hides NEW secrets', () => {
  const dotEnv = (suffix) => ['', 'env', suffix].join('.');
  it('a phone number added to the example env file fails the check', () => {
    fails(dotEnv('example'), `CONTACT=${phone}`);
  });
  it('a token (not the known webhook) added to the production env file fails the check', () => {
    fails(dotEnv('production'), `SECRET=${run.join('')}`);
  });
});

const quiet = (text, name = 'a.md') => expect(scan(name, text).failing, text).toEqual([]);

describe('SD-1 (i): base64 with two or more "/" is skipped', () => {
  it('a 42-character token containing two slashes fails', () => {
    fails('a.txt', `key=${run[0]}/${run[1]}/${run[2]}${run[3]}`);
  });
  it('a long random-looking path (slashes between random segments) fails', () => {
    fails('a.txt', `path=${run[0]}/${run[1]}/${run[2]}/${run[3]}/x`);
  });
});

describe('SD-1 (j): URL-safe tokens escape', () => {
  it('a base64url token with "-" and "_" fails', () => {
    fails('a.txt', `token=${run[0]}-${run[1]}_${run[2]}-${run[3]}`);
  });
  it('a GitHub-style prefixed token (prefix, underscore, 36 chars) fails', () => {
    fails('a.txt', `token=${'ghp'}_${run.join('').slice(0, 36)}`);
  });
  it('a shorter prefixed token (a lowercase-only body) still fails', () => {
    fails('a.txt', `token=${'gh' + 'o'}_${'a1b2c3d4e5'.repeat(4).slice(0, 36)}`);
  });
});

describe('S-14: token rules leave ordinary text alone', () => {
  it('does not flag long file paths, identifiers, URLs, dates, versions or prices', () => {
    for (const line of [
      'see docs/v2/architecture/lld/LLD-03-checkout-flow-and-order-recording/Final_Notes-2026.md',
      'branch task/S-14-pii-gaps-for-the-scanner-after-the-SD1-breaker-round-2',
      'https://example.org/products/handmade-crochet-sunflower-keychain-set/reviews/2026-Summer-Edition-Gift',
      'const PRODUCT_CATALOGUE_CHECKOUT_SUMMARY_VALIDATION_RESULT_2 = 1',
      'Released 2026-12-18T10:30:00Z as v1.2.3-beta.4+build.20261218, price Rs 1,299.00',
      'src/components/HeroBanner/HeroBannerVariantTwo/HeroBannerVariantTwoMobileLayout2.astro',
    ]) quiet(line);
  });
});

describe('SD-1 (k): files that cannot be scanned do not pass silently', () => {
  it('a file with a NUL byte is reported', () => {
    fails('a.txt', `${phone}\0`);
  });
  it('a UTF-16 file (PowerShell 5 redirect default) is reported', () => {
    const asRead = Buffer.from(`﻿call ${phone}`, 'utf16le').toString('utf8');
    fails('orders.txt', asRead);
  });
  it('an unreadable file is reported (failing list or a thrown error)', () => {
    let out;
    try {
      out = scanFiles(['locked.txt'], () => {
        throw new Error('EACCES');
      });
    } catch {
      return; // failing loudly is fine
    }
    expect(out.failing.length).toBeGreaterThan(0);
  });
  it('S-14: the finding names the file but never the content', () => {
    const out = scan('orders.txt', `${phone}\0`);
    expect(out.failing).toEqual([{ file: 'orders.txt', rule: 'unscannable-file', line: 0 }]);
    const locked = scanFiles(['locked.txt'], () => {
      throw new Error(`EACCES ${phone}`);
    });
    expect(locked.failing).toEqual([{ file: 'locked.txt', rule: 'unreadable-file', line: 0 }]);
  });
  it('S-14: binary extensions in the skip list stay skipped, even when unreadable', () => {
    const out = scanFiles(['logo.png', 'package-lock.json'], () => {
      throw new Error('should not be read');
    });
    expect(out.failing).toEqual([]);
  });
  it('S-14: ordinary text (empty file, CRLF, non-ASCII) still passes', () => {
    quiet('', 'empty.md');
    quiet('line one\r\nधन्यवाद, ₹1,299 — handmade\r\n', 'notes.md');
  });
});

describe('S-14 (h): known files keep only what they hold today', () => {
  const dotEnv = (suffix) => ['', 'env', suffix].join('.');
  const hook = ['https://script.google.com/macros/s/', 'Ab3dE5gH7j'.repeat(5), '/exec'].join('');
  it('a webhook-shaped value that is not in the known list fails in a known file', () => {
    expect(scan(dotEnv('production'), `URL=${hook}`).failing.map((h) => h.rule)).toEqual(['webhook-url']);
  });
  it('a value whose hash is in the known list stays report-only', () => {
    const matched = hook.slice('https://'.length, -'/exec'.length); // what the webhook rule matches
    const key = hashValue(`webhook-url|${matched.toLowerCase()}`);
    KNOWN_FINDING_HASHES.add(key);
    try {
      const out = scan(dotEnv('production'), `URL=${hook}`);
      expect(out.failing).toEqual([]);
      expect(out.reportOnly.map((h) => h.rule)).toEqual(['webhook-url']);
      // the same value in any other file is still a failure
      expect(scan('a.md', `URL=${hook}`).failing.length).toBe(1);
      // and a new phone number next to it still fails
      expect(scan(dotEnv('production'), `URL=${hook}\nP=${phone}`).failing.map((h) => h.rule)).toEqual(['phone']);
    } finally {
      KNOWN_FINDING_HASHES.delete(key);
    }
  });
  it('placeholder text in a known file passes', () => {
    quiet('PUBLIC_ORDER_WEBHOOK=\n# set this to your deployed script URL', dotEnv('example'));
  });
});

describe('SD-1 (l): phone numbers written with a separator pass', () => {
  for (const [label, line] of [
    ['space', `call ${spaced(' ')}`],
    ['hyphen', `call ${spaced('-')}`],
    ['country code and space', `call +91 ${spaced(' ')}`],
  ]) {
    it(`5+5 digits with a ${label} fails`, () => fails('a.md', line));
  }

  it('does not flag dates, versions, prices, ranges or an https URL with a long path', () => {
    const ok = [
      'Released 2026-12-18 and 18-12-2026 and 2026 12 18',
      'node 20.11.1 and v9.8.7.6543 and 98765.43210',
      'Price Rs 98,765 or ₹ 98765 - 43210 items', // spaces around the hyphen are not a phone number
      'Order 12345-67890 shipped', // starts with 1, not a mobile prefix
      'See https://example.org/docs/guides/setup-notes/page-98765-43210/index.html',
      'Set 98765 98765 98765 for the test', // three groups are not one number
      'src/data/98765-43210.json',
    ];
    for (const line of ok) expect(scan('a.md', line).failing, line).toEqual([]);
  });
});
