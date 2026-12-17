// SD-1 breaker: claims (h)-(l) against scripts/ci/check-pii.mjs, using an injected reader only
// DEFERRED (lead, 17 Dec 2026): the PII scanner gaps need their own task (S-14). Remove .fails when fixed.
// (no real files are read). These tests FAIL today. All values are synthetic and built at runtime.
import { describe, expect, it } from 'vitest';
import { scanFiles } from '../scripts/ci/check-pii.mjs';

const scan = (name, text) => scanFiles([name], () => text);
const fails = (name, text) => expect(scan(name, text).failing.length).toBeGreaterThan(0);

const phone = ['98765', '43210'].join('');
const spaced = (sep) => ['98765', '43210'].join(sep);
const run = ['Ab3dE5gH7j', 'K9mN1pQ3sT', '5vW7yZ9bC1', 'eF3hJ5kL7n']; // 4 x 10 mixed chars

describe('SD-1 (h): known-file exemption hides NEW secrets', () => {
  const dotEnv = (suffix) => ['', 'env', suffix].join('.');
  it.fails('a phone number added to the example env file fails the check', () => {
    fails(dotEnv('example'), `CONTACT=${phone}`);
  });
  it.fails('a token (not the known webhook) added to the production env file fails the check', () => {
    fails(dotEnv('production'), `SECRET=${run.join('')}`);
  });
});

describe('SD-1 (i): base64 with two or more "/" is skipped', () => {
  it.fails('a 42-character token containing two slashes fails', () => {
    fails('a.txt', `key=${run[0]}/${run[1]}/${run[2]}${run[3]}`);
  });
});

describe('SD-1 (j): URL-safe tokens escape', () => {
  it.fails('a base64url token with "-" and "_" fails', () => {
    fails('a.txt', `token=${run[0]}-${run[1]}_${run[2]}-${run[3]}`);
  });
  it.fails('a GitHub-style prefixed token (prefix, underscore, 36 chars) fails', () => {
    fails('a.txt', `token=${'ghp'}_${run.join('').slice(0, 36)}`);
  });
});

describe('SD-1 (k): files that cannot be scanned do not pass silently', () => {
  it.fails('a file with a NUL byte is reported', () => {
    fails('a.txt', `${phone}\0`);
  });
  it.fails('a UTF-16 file (PowerShell 5 redirect default) is reported', () => {
    const asRead = Buffer.from(`﻿call ${phone}`, 'utf16le').toString('utf8');
    fails('orders.txt', asRead);
  });
  it.fails('an unreadable file is reported (failing list or a thrown error)', () => {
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
});

describe('SD-1 (l): phone numbers written with a separator pass', () => {
  for (const [label, line] of [
    ['space', `call ${spaced(' ')}`],
    ['hyphen', `call ${spaced('-')}`],
    ['country code and space', `call +91 ${spaced(' ')}`],
  ]) {
    it.fails(`5+5 digits with a ${label} fails`, () => fails('a.md', line));
  }
});
