// Release test (REL, tk-test-breaker): what gets past the checks of the build. Everything here is made up.
// A test with "fails" shows a finding of work/REL/tests/breaker.md: take the word away together with the repair.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { distProblems } from '../../scripts/check-dist.mjs';
import { pullSiteData } from '../../scripts/pull-site-data.mjs';
import { EMAIL } from '../contracts/load.mjs';

let dist: string;
beforeEach(() => void (dist = mkdtempSync(join(tmpdir(), 'rel-dist-'))));
afterEach(() => rmSync(dist, { recursive: true, force: true }));
const problemsWith = (text: string) => {
  writeFileSync(join(dist, 'index.html'), `<p>${text}</p>`);
  return distProblems({ dist, env: {}, files: {} });
};

/** A made-up phone in the usual groups, and an email and a UPI ID. */
const [a, b, c] = ['987', '600', ['01', '23'].join('')];
const ten = a + b + c;
const [mail, host] = EMAIL.split('@');
const upi = ['stranger', 'okaxis'].join('@');

describe('REL-A: a contact of a stranger in the built site', () => {
  it('control: the plain forms are found', () => {
    for (const text of [ten, `+91 ${ten}`, `${ten.slice(0, 5)} ${ten.slice(5)}`, EMAIL]) expect(problemsWith(text), text.length + ' signs').toHaveLength(1);
  });
  it.each([
    ['a phone in the groups 3-3-4', `${a} ${b} ${c}`],
    ['a phone with 0091', `0091${ten}`],
    ['a phone after a full stop', `Call us.${ten}`],
    ['a phone in the text of a WhatsApp link', `<a href="https://wa.me/?text=call%20${ten}">x</a>`],
    ['a phone with &nbsp;', `${ten.slice(0, 5)}&nbsp;${ten.slice(5)}`],
    ['an email written with &#64;', `${mail}&#64;${host}`],
    ['an email written with %40', `${mail}%40${host}`],
    ['a UPI ID', upi],
  ])('%s is found', (_name, text) => {
    expect(problemsWith(text)).not.toEqual([]);
  });
});

describe('REL-B: the two addresses of the live site are swapped', () => {
  const at = (id: string) => `https://script.google.com/macros/s/${id}${'0'.repeat(20)}/exec`;
  let live: Server;
  let site: string;
  beforeEach(async () => {
    live = createServer((_req, res) => void res.writeHead(404).end()); // the live site before the first release
    await new Promise<void>((ok) => live.listen(0, '127.0.0.1', ok));
    site = `http://127.0.0.1:${(live.address() as any).port}`;
  });
  afterEach(() => void live.close());
  // Without a token nobody asks the script, so nobody sees that it is the old one.
  it('a build of main without BUILD_TOKEN says that the order script was not tried', async () => {
    const said: string[] = [];
    const files = { PUBLIC_SITE_URL: site, PUBLIC_API_URL: at('OLD-shop'), PUBLIC_ORDER_WEBHOOK_URL: at('NEW-shop') };
    let stopped = '';
    await pullSiteData({ root: dist, env: { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }, files, log: (t: string) => said.push(t) }).catch((e: Error) => (stopped = e.message));
    expect(stopped + said.filter((t) => t.includes('WARNING')).join()).not.toBe('');
  });
});
