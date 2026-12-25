// check-pii and the shop's own published contact details: a value in the public contact fields of
// src/config/site.mjs or legal.mjs is allowed everywhere; everything else stays refused.
// Every address and number here is made up and put together when the test runs, so this file stays clean.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { publicContacts, scanFiles, scanText } from '../../scripts/ci/check-pii.mjs';

const at = String.fromCharCode(64);
const mail = (name) => `${name}${at}example-shop.test`;
const phone = (last) => `9${'12345678'}${last}`;
const spaced = (n) => `+91 ${n.slice(0, 5)} ${n.slice(5)}`;

const SHOP = { whatsapp: phone(1), care: phone(2), grievance: phone(3), email: mail('hello'), careEmail: mail('care'), person: mail('asha') };
const site = [
  'export const SITE = {',
  `  // email: '${mail('commented')}',`,
  `  whatsapp: "91${SHOP.whatsapp}",`,
  `  email: '${SHOP.email}', // shown in the footer`,
  '  upi: {',
  `    vpa: '${'shop'}${at}oksbi',`,
  '  },',
  '};',
].join('\n');
const legal = [
  'export const LEGAL = {',
  `  careEmail: '${SHOP.careEmail}', // customer care email`,
  `  carePhone: '${spaced(SHOP.care)}',`,
  `  grievanceContact: 'Asha, ${SHOP.person} or ${SHOP.grievance}',`,
  `  sellerAddress: '',`,
  '};',
].join('\n');
const config = (file) => (file.endsWith('site.mjs') ? site : legal);
const allowed = publicContacts(config);
const rules = (text) => scanText(text, allowed).map((h) => h.rule);

describe('the published contact details are allowed', () => {
  it.each(Object.entries(SHOP))('%s, wherever it is written', (_name, value) => {
    expect(rules(`Write to us: ${value}.`)).toEqual([]);
  });

  it('a phone in another spelling of the same number, and an address in other capitals', () => {
    expect(rules(`call ${spaced(SHOP.whatsapp)} or +91${SHOP.care}`)).toEqual([]);
    expect(rules(SHOP.email.toUpperCase())).toEqual([]);
  });
});

describe('everything else stays refused', () => {
  it('another number or address, also on a line with a published one', () => {
    expect(rules(`${SHOP.email} ${mail('customer')}`)).toEqual(['email']);
    expect(rules(`${SHOP.whatsapp} and ${phone(9)}`)).toEqual(['phone']);
  });

  it('a value in a comment of the config, and a payment ID in it', () => {
    expect(rules(mail('commented'))).toEqual(['email']);
    expect(rules(`${'shop'}${at}oksbi`)).toContain('upi-id');
  });

  it('nothing from the config when it cannot be read', () => {
    const none = publicContacts(() => {
      throw new Error('gone');
    });
    expect(scanText(SHOP.email, none).map((h) => h.rule)).toEqual(['email']);
  });

  it('a published value is read from the two config files only, not from the file being checked', () => {
    const file = `  email: '${mail('customer')}',`;
    expect(scanFiles(['notes.txt'], () => file, allowed).failing).toHaveLength(1);
  });
});

describe('the script itself', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tk-pii-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const put = (file, text) => {
    mkdirSync(join(dir, 'src/config'), { recursive: true });
    writeFileSync(join(dir, file), text);
  };
  const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
  const run = () => spawnSync(process.execPath, [resolve('scripts/ci/check-pii.mjs')], { cwd: dir, encoding: 'utf8' });

  it('passes a changed config, then refuses a stranger without printing it', () => {
    // Without the commented address and the payment ID above: both are rightly refused.
    put('src/config/site.mjs', site.split('\n').filter((l) => !/\/\/ email|vpa/.test(l)).join('\n'));
    put('src/config/legal.mjs', legal);
    put('page.md', `Mail ${SHOP.careEmail} or call ${SHOP.care}.`);
    git('init', '-q');
    git('add', '-A');
    const clean = run();
    expect(clean.status, clean.stderr).toBe(0);

    const stranger = { email: mail('customer'), phone: phone(7) };
    put('page.md', `${stranger.email}\n${stranger.phone}`);
    const refused = run();
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('email at page.md:1');
    expect(refused.stderr).toContain('phone at page.md:2');
    for (const value of [...Object.values(stranger), ...Object.values(SHOP)]) {
      expect(refused.stdout + refused.stderr).not.toContain(value);
    }
  });
});

// A built page is one long line, read in pieces. Where a cut fell into the shop's own address, the build stopped.
describe('an address where a long line is cut', () => {
  const line = (before, value) => `${'x '.repeat(before / 2)}<a>${value}</a>${' y'.repeat(4000)}`;
  const places = Array.from({ length: 60 }, (_, i) => 3940 + 2 * i);
  const emails = (value, allowed) => places.map((n) => scanText(line(n, value), allowed).filter((h) => h.rule === 'email').length);

  it('of the shop is never a find', () => {
    expect(emails(SHOP.email, new Set([`email|${SHOP.email}`]))).toEqual(places.map(() => 0));
  });
  it('of anybody else is one find, wherever it stands', () => {
    expect(emails(mail('stranger'), new Set())).toEqual(places.map(() => 1));
  });
  it('that starts like the one of the shop is a find too', () => {
    const short = `hello${at}example-shop.co`;
    expect(emails(`${short}.test`, new Set([`email|${short}`]))).toEqual(places.map(() => 1));
  });
});
