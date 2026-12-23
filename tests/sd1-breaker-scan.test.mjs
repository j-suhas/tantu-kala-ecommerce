// SD-1 breaker: claims (h)-(l) against scripts/ci/check-pii.mjs, using an injected reader only
// (no real files are read). Closed by task S-14 (the old it.fails marks are gone).
// All values are synthetic and built at runtime.
import { describe, expect, it } from 'vitest';
import { KNOWN_FINDING_HASHES, hashValue, scanFiles, scanText, trackedFiles } from '../scripts/ci/check-pii.mjs';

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

// ---- S-14 fix round 1 (security review) ----
const rulesOf = (text, name = 'a.txt') => scan(name, text).failing.map((h) => h.rule);

describe('S-14 fix 1 (Major 1): the file list is read NUL-separated', () => {
  const names = ['img/café-photo.jpg', 'docs/a "quoted" name.md', ['line', 'break.txt'].join('\n'), 'plain.md'];
  it('asks git for -z and splits on NUL, keeping non-ASCII, quote and newline names whole', () => {
    let seen;
    const out = trackedFiles((cmd, args) => {
      seen = [cmd, ...args];
      return names.join('\0') + '\0';
    });
    expect(seen).toEqual(expect.arrayContaining(['git', 'ls-files', '-z']));
    expect(out).toEqual(names);
  });
  it('a tracked name with non-ASCII characters is scanned, not reported as unreadable', () => {
    const out = scanFiles(names, () => 'harmless text');
    expect(out.failing).toEqual([]);
  });
  it('works against the real repository (non-empty list of names)', () => {
    const real = trackedFiles();
    expect(real.length).toBeGreaterThan(0);
    expect(real.every((f) => !f.startsWith('"'))).toBe(true);
  });
});

describe('S-14 fix 2 (Major 2, gap h): a webhook span is cut out before the rest of the run is judged', () => {
  const dotEnv = (suffix) => ['', 'env', suffix].join('.');
  const id = 'Ab3dE5gH7j'.repeat(5);
  const hook = ['https://script.google.com/macros/s/', id, '/exec'].join('');
  const token = run.join(''); // 40 mixed characters
  const matched = hook.slice('https://'.length, -'/exec'.length);
  const key = hashValue(`webhook-url|${matched.toLowerCase()}`);
  it('a token appended to the known URL in a known file fails; the plain URL stays report-only', () => {
    KNOWN_FINDING_HASHES.add(key);
    try {
      const plain = scan(dotEnv('production'), `URL=${hook}`);
      expect(plain.failing).toEqual([]);
      expect(plain.reportOnly.map((h) => h.rule)).toEqual(['webhook-url']);
      for (const joiner of ['/', '-', '_']) {
        const out = scan(dotEnv('production'), `URL=${hook}${joiner}${token}`);
        expect(out.failing.map((h) => h.rule), joiner).toEqual(['base64-token']);
        expect(out.reportOnly.map((h) => h.rule), joiner).toEqual(['webhook-url']);
      }
    } finally {
      KNOWN_FINDING_HASHES.delete(key);
    }
  });
  it('a token glued in front of the URL is judged on its own too', () => {
    expect(rulesOf(`x=${token}//${hook.slice('https://'.length)}`)).toContain('base64-token');
  });
  it('the URL alone is still reported once, in any file', () => {
    expect(rulesOf(`URL=${hook}`)).toEqual(['webhook-url']);
  });
});

describe('S-14 fix 3 (Minor 3): phone shapes', () => {
  const A = '98765';
  const B = '43210';
  const all = A + B;
  const seps = {
    'en dash': '–',
    'em dash': '—',
    'non-breaking hyphen': '‑',
    'non-breaking space': ' ',
    'zero-width space': '​',
    'two spaces': '  ',
    'space and zero-width space': ' ​',
    'hyphen and space': '- ',
  };
  for (const [label, sep] of Object.entries(seps)) {
    it(`5+5 digits split by ${label} fails`, () => fails('a.md', `call ${A}${sep}${B} now`));
  }
  it('an optional leading 0 fails, joined or split', () => {
    fails('a.md', `call 0${all}`);
    fails('a.md', `call 0${A} ${B}`);
    fails('a.md', `call 0${A}-${B}`);
  });
  it('an optional parenthesis around the first group fails', () => {
    fails('a.md', `call (${A}) ${B}`);
    fails('a.md', `call (${A})-${B}`);
    fails('a.md', `call +91 (${A}) ${B}`);
    fails('a.md', `call (${A} ${B})`);
  });
  it('the country code with the new separators fails', () => {
    fails('a.md', `call +91​${all}`);
    fails('a.md', `call 91–${all}`);
    fails('a.md', `call +91 ${A}‑${B}`);
  });
  it('look-alikes stay clean', () => {
    const lines = [
      'Released 2026–12–18 and 18–12–2026 and 2026 12 18',
      'Price Rs 1,00,000 and 2,00,000—3,00,000 or 99,999',
      'node v9.8.7.6543 and v1.2.3 and 1.0.0-rc.1',
      `Ids 12345 ${A} ${B} shipped`, // 5+5 inside a longer run of groups
      `${A}–${B}–${A}`,
      `(${A}) ${B} ${A}`,
      `${A} ${B} 12345`,
      `${all}1`, // 11 digits, not starting with 0
      `1${all}`,
      `10${all}`,
      `0${all}1`, // 12 digits
      `v1.${all} and 1.0${all}`, // dotted
      `Price ${A} - ${B} items`, // spaces around a hyphen are three separators
      `Price ${A} – ${B} items`,
      `src/data/0${A}-${B}.json`,
      `(${A})${B}`, // no separator at all
      `Order 12345–67890 shipped`,
    ];
    for (const line of lines) quiet(line);
  });
  it('allow-listed business numbers stay allowed in the new shapes and never hide a real one', () => {
    const allowed = ['8999', '282304'].join('');
    const [a1, a2] = [allowed.slice(0, 5), allowed.slice(5)];
    quiet(`0${allowed}`);
    quiet(`${a1}–${a2} and (${a1}) ${a2}`);
    expect(rulesOf(`0${allowed} and (${A}) ${B}`)).toEqual(['phone']);
  });
});

describe('S-14 fix 4 (Minor 4): data: URIs and SRI hashes are exempt from the base64 rule only', () => {
  const b64 = (n) => ['Ab3dE5gH7+', 'K9mN1pQ3s/', '5vW7yZ9bC1', 'eF3hJ5kL7n', 'Pq2Rs4Tu6V', 'wX8yZ0aB2c', 'D4eFgH6iJ8', 'kL0mN2oP4q'].join('').slice(0, n);
  const token = run.join('');
  it('SRI hashes (sha256, sha384, sha512) are clean', () => {
    quiet(`<script src="/a.js" integrity="sha256-${b64(43)}=" crossorigin></script>`);
    quiet(`<link integrity="sha384-${b64(64)}" rel="stylesheet">`);
    quiet(`<link integrity="sha512-${b64(80)}Ab3dE6==" rel="stylesheet">`);
  });
  it('a real token on the same line as an SRI hash is still caught', () => {
    expect(rulesOf(`integrity="sha384-${b64(64)}" token=${token}`)).toEqual(['base64-token']);
    expect(rulesOf(`token=${token} integrity="sha384-${b64(64)}"`)).toEqual(['base64-token']);
  });
  it('a token with an SRI-like prefix of the wrong length is not exempt', () => {
    expect(rulesOf(`k=sha384-${token}`)).toEqual(['base64-token']);
  });
  it('data: URIs are clean', () => {
    quiet(`<img src="data:image/png;base64,${b64(80)}==">`);
    quiet(`a{background:url(data:image/svg+xml;base64,${b64(80)})}`);
  });
  it('a real token on the same line as a data: URI is still caught', () => {
    expect(rulesOf(`<img src="data:image/png;base64,${b64(80)}"> k=${token}`)).toEqual(['base64-token']);
    expect(rulesOf(`k=${token} <img src="data:image/png;base64,${b64(80)}">`)).toEqual(['base64-token']);
  });
  it('the word "data:" followed by a space does not exempt a token', () => {
    expect(rulesOf(`data: ${token}`)).toEqual(['base64-token']);
  });
});

describe('S-14 fix 5 (Minor 5): more binary types are skipped', () => {
  it('avif, mp4, otf, heic, webm and svgz are never read', () => {
    const out = scanFiles(['a.avif', 'b.MP4', 'c.otf', 'd.heic', 'e.webm', 'f.svgz'], () => {
      throw new Error('should not be read');
    });
    expect(out.failing).toEqual([]);
  });
});

describe('S-14 fix 6 (Minor 6): more prefixed-token rules', () => {
  const body = (n) => run.join('').slice(0, n);
  const cases = {
    'sk-': `${'sk'}-${body(32)}`,
    'sk_live_': `${'sk'}_${'live'}_${body(24)}`,
    'rk_live_': `${'rk'}_${'live'}_${body(24)}`,
    'rzp_live_': `${'rzp'}_${'live'}_${body(14)}`,
    'rzp_test_': `${'rzp'}_${'test'}_${body(14)}`,
    'JWT shape': ['eyJ' + body(17), 'eyJ' + body(30), body(30)].join('.'),
    'PEM header': ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
    'PEM header with algorithm': ['-----BEGIN', 'RSA', 'PRIVATE KEY-----'].join(' '),
    'AIza key (39 characters)': 'AIza' + 'a1b2c3d4e5'.repeat(4).slice(0, 35),
  };
  for (const [label, value] of Object.entries(cases)) {
    it(`${label} is reported as prefixed-token, without the value`, () => {
      const out = scan('a.txt', `x=${value}\n`);
      expect(out.failing.map((h) => h.rule)).toContain('prefixed-token');
      expect(JSON.stringify(out)).not.toContain(value);
      expect(out.failing.every((h) => h.line === 1)).toBe(true);
    });
  }
  it('the AIza key length is 39', () => expect(cases['AIza key (39 characters)']).toHaveLength(39));
  it('ordinary words stay clean', () => {
    for (const line of [
      'task-force and risk-adjusted-pricing-model-for-handmade-gifts and desk-organiser-set',
      'the key sk-... goes here, or rzp_live_ and rk_live_ as placeholders',
      'a JWT starts with eyJ and has three parts',
      'Use -----BEGIN PUBLIC KEY----- for the public half',
      'AIza prefix, short AIzaSyA1',
    ]) quiet(line);
  });
});

describe('S-14 fix 7 (Minor 8): one very long line cannot hang the scan', () => {
  const timed = (text) => {
    const t0 = performance.now();
    const out = scan('a.txt', text);
    return { ms: performance.now() - t0, out };
  };
  it('a 200,000-character run with no "@" finishes in under 2 seconds', () => {
    const { ms, out } = timed('g'.repeat(200_000)); // "g" is not a hex digit, so no other rule fires
    expect(out.failing).toEqual([]);
    expect(ms).toBeLessThan(2000);
  });
  it('a 200,000-character dotted run finishes in under 2 seconds', () => {
    const { ms, out } = timed('a.b-c'.repeat(40_000));
    expect(out.failing).toEqual([]);
    expect(ms).toBeLessThan(2000);
  });
  it('a long line with "@" at the end of every chunk-sized stretch also finishes in time', () => {
    const { ms } = timed(('a'.repeat(3999) + '@').repeat(50));
    expect(ms).toBeLessThan(2000);
  });
  it('an email far into a long line, and one across a chunk boundary, are still found', () => {
    const mail = ['jane.doe', '@', 'mailbox', '.com'].join('');
    const farAway = ' '.repeat(150_000) + mail;
    expect(rulesOf(farAway)).toContain('email');
    const across = ' '.repeat(3995) + mail + ' '.repeat(5000);
    expect(rulesOf(across)).toEqual(['email']);
    const upi = ['jane', '@', 'okaxis'].join('');
    expect(rulesOf(' '.repeat(3995) + upi + ' '.repeat(5000))).toContain('upi-id');
  });
  it('the same value is not reported twice where chunks overlap', () => {
    const mail = ['jane.doe', '@', 'mailbox', '.com'].join('');
    const text = ' '.repeat(3850) + mail + ' '.repeat(6000);
    expect(scanText(text).filter((h) => h.rule === 'email')).toHaveLength(1);
  });
});
