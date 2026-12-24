// The first step of the build, against a small server on this computer (LLD-07 §3; THREATS R-34, R-47 to R-49).
// Addresses and tokens are made up; nothing here can reach the real order script.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SETTINGS } from '../../src/config/settings.mjs';
import { BuildStop } from '../../scripts/build-target.mjs';
import { GENERATED, pullSiteData, TRIES, TRY_MS, WAITS_MS } from '../../scripts/pull-site-data.mjs';
import { load, PHONE, EMAIL } from '../contracts/load.mjs';

const TOKEN = 'FAKE-build-token-00001';
const example = (id: string) => structuredClone(load('site.export').cases.find((c: any) => c.id === id));
const good = () => example('settings and reviews').reply;

let server: Server;
let url: string;
let asked: { body: any; path: string }[] = [];
/** What the server says to each question; the last one repeats. An "end" cuts the connection. */
let answers: unknown[] = [];
beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (part) => (body += part));
    req.on('end', () => {
      asked.push({ body: JSON.parse(body), path: req.url! });
      const answer = answers[Math.min(asked.length, answers.length) - 1];
      if (answer === 'cut') req.socket.destroy();
      else if (answer !== 'silent') res.end(typeof answer === 'string' ? answer : JSON.stringify(answer));
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/macros/s/FAKE/exec`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

let root: string;
let said: string[];
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pull-'));
  asked = [];
  answers = [good()];
  said = [];
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const file = () => join(root, GENERATED);
const saved = () => JSON.parse(readFileSync(file(), 'utf8'));
const pull = (env: object = {}, files: object = {}, tryMs = 5000) =>
  pullSiteData({
    root,
    env: { BUILD_TOKEN: TOKEN, PUBLIC_API_URL: url, ...env },
    files,
    tryMs,
    waitsMs: [1, 1],
    log: (line: string) => said.push(line),
  });
const stopped = async (reply: unknown, env = {}) => {
  answers = [reply];
  const error = await pull(env).then(() => null, (e: Error) => e);
  expect(error, 'the build must stop').toBeInstanceOf(BuildStop);
  expect(existsSync(file())).toBe(false);
  expect(error!.message).not.toContain(TOKEN);
  expect(error!.message).not.toContain(url);
  return error!.message;
};
const fellBack = async (...replies: unknown[]) => {
  answers = replies;
  await pull({}, {}, replies[0] === 'silent' ? 300 : 5000);
  expect(saved()).toEqual({ settings: SETTINGS, reviews: [], settingsVersion: 'committed', source: 'fallback' });
  expect(said.join('\n')).toContain('WARNING');
  expect(said.join('\n')).not.toContain(TOKEN);
  expect(said.join('\n')).not.toContain(url);
};

describe('without a token', () => {
  it.each([undefined, ''])('asks nobody and leaves no file: the committed settings count (%s)', async (BUILD_TOKEN) => {
    expect(await pull({ BUILD_TOKEN })).toBe('defaults');
    expect(asked).toEqual([]);
    expect(existsSync(file())).toBe(false);
  });

  it('a preview never sends the token of the live script', async () => {
    const env = { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'v2', PREVIEW_API_URL: `https://script.example/macros/s/TEST${'0'.repeat(20)}/exec` };
    expect(await pull(env, { PUBLIC_API_URL: 'https://script.example/macros/s/LIVE/exec' })).toBe('defaults');
    expect(asked).toEqual([]);
  });
});

describe('a good reply', () => {
  it('gives the settings and reviews of the Sheet', async () => {
    expect(await pull()).toBe('sheet');
    const { settings, reviews, settingsVersion } = good().data;
    expect(saved()).toEqual({ settings, reviews, settingsVersion, source: 'sheet' });
  });

  it('asks once, with the message of the contract and the token in the body only', async () => {
    await pull({ PUBLIC_BUILD_ID: 'sample-build-1' });
    expect(asked).toEqual([{ body: example('settings and reviews').request, path: '/macros/s/FAKE/exec' }]);
  });

  it('writes the token nowhere', async () => {
    await pull();
    expect(readFileSync(file(), 'utf8') + said.join('\n')).not.toContain(TOKEN);
  });

  it('works without reviews', async () => {
    answers = [example('no reviews yet').reply];
    await pull();
    expect(saved().reviews).toEqual([]);
  });

  it('keeps a script tag in a review as the text it is (R-34)', async () => {
    const reply = good();
    reply.data.reviews[0].text = 'I <3 it </script><script>alert(1)</script>';
    reply.data.reviews[0].displayName = '<script>x</script>';
    answers = [reply];
    await pull();
    expect(saved().reviews).toEqual(reply.data.reviews);
  });
});

describe('no usable reply: the build goes on with the committed settings', () => {
  const busy = () => example('try again').reply;

  it.each([
    ['no answer', 'cut'],
    ['an answer that never comes', 'silent'],
    ['a Google error page', '<!DOCTYPE html><title>Error</title>'],
    ['half a reply', '{"ok":true,"data":{'],
    ['JSON that is no reply', '[]'],
    ['a busy script', busy()],
  ])('%s', async (_name, answer) => {
    await fellBack(answer);
    expect(asked).toHaveLength(TRIES);
  });

  it('nobody listens at the address', async () => {
    expect(await pull({ PUBLIC_API_URL: 'http://127.0.0.1:1/exec' })).toBe('fallback');
  });

  it('a second or third try that works counts', async () => {
    answers = ['<html>', busy(), good()];
    expect(await pull()).toBe('sheet');
    expect(asked).toHaveLength(3);
  });

  it('stays under 60 seconds in all', () => {
    expect(WAITS_MS).toHaveLength(TRIES - 1);
    expect(TRIES * TRY_MS + WAITS_MS.reduce((a, b) => a + b, 0)).toBeLessThan(60_000);
  });
});

describe('a refusal or a wrong reply stops the build', () => {
  it('wrong token', async () => {
    expect(await stopped(example('wrong token').reply)).toContain('BUILD_TOKEN');
    expect(asked).toHaveLength(1);
  });

  it('a wrong token after too many tries: a right one never gets this answer', async () => {
    expect(await stopped(example('too many tries').reply)).toContain('BUILD_TOKEN');
    expect(asked).toHaveLength(1);
  });

  it('settings in the Sheet that are not allowed', async () => {
    expect(await stopped(example('settings in the Sheet are not valid').reply)).toMatch(/Settings tab[^]*0 to 500[^]*more than the delivery charge, up to 10,000[^]*1 to 50[^]*twice/);
    expect(asked).toHaveLength(1);
  });

  it('settings our own check refuses, with every reason', async () => {
    const reply = good();
    reply.data.settings.offers.codes[0].percentOff = 90;
    reply.data.settings.shipping.standard = -5;
    const message = await stopped(reply);
    expect(message).toContain('shipping.standard');
    expect(message).toContain('from 1 to 50');
  });

  it('a UPI ID among the settings (R-05)', async () => {
    const reply = good();
    reply.data.settings.upi = { vpa: 'sample' };
    expect(await stopped(reply)).toContain('never set here');
  });

  it.each([
    ['the reply', (r: any) => (r.debug = 1)],
    ['the data', (r: any) => (r.data.orders = [])],
    ['a review', (r: any) => (r.data.reviews[0].phoneNumber = 'x')],
    ['the settings', (r: any) => (r.data.settings.revenueTarget = 1)],
  ])('a field the contract does not list, in %s', async (_where, change) => {
    const reply = good();
    change(reply);
    await stopped(reply);
  });

  it('an empty success, and the answer of another script', async () => {
    await stopped(example('hidden field filled').reply);
    await stopped({ ok: false, error: 'unknown action' });
    await stopped({ ok: false, error: { code: 'ALREADY_PAID', message: 'x', retryable: false } });
  });

  it.each([
    ['rating 6', { rating: 6 }],
    ['rating as text', { rating: '5' }],
    ['rating 4.5', { rating: 4.5 }],
    ['no text', { text: '' }],
    ['501 characters', { text: 'x'.repeat(501) }],
    ['a hidden character', { text: 'nice\u202E' }],
    ['a name of 41 characters', { displayName: 'x'.repeat(41) }],
    ['a name on two lines', { displayName: 'a\nb' }],
    ['a date that does not exist', { date: '2026-02-30' }],
    ['a slug with capitals', { productSlug: 'Sample' }],
  ] as [string, any][])('a review with %s', async (_name, change) => {
    const reply = good();
    Object.assign(reply.data.reviews[1], change);
    const message = await stopped(reply);
    const { productSlug, date } = reply.data.reviews[1];
    const about = [change.productSlug ? '' : productSlug, change.date ? '' : date].filter(Boolean).join(', ');
    expect(message).toContain(`review 2 (${about})`);
  });

  it('a phone number or an email in a review, without repeating it (R-47)', async () => {
    const spaced = `${PHONE.slice(0, 5)} ${PHONE.slice(5)}`;
    const split = `${PHONE.slice(0, 5)}\n${PHONE.slice(5)}`;
    for (const change of [{ text: `Call ${PHONE}` }, { text: `Call ${spaced}` }, { text: split }, { displayName: EMAIL }]) {
      const reply = good();
      Object.assign(reply.data.reviews[0], change);
      const message = await stopped(reply);
      expect(message).toContain('phone number or an email');
      expect(message).not.toContain(PHONE);
      expect(message).not.toContain(EMAIL);
    }
  });

  it('a phone number in a label', async () => {
    const reply = good();
    reply.data.settings.offers.auto[0].label = `Call ${PHONE}`;
    expect(await stopped(reply)).toContain('phone number or an email');
  });

  it('a token that cannot be right is not sent at all', async () => {
    expect(await stopped(good(), { BUILD_TOKEN: 'short' })).toContain('BUILD_TOKEN');
    expect(await stopped(good(), { BUILD_TOKEN: `${TOKEN}\n` })).toContain('BUILD_TOKEN');
    expect(asked).toEqual([]);
  });

  it('a token without an address, or an address on the open web without https', async () => {
    expect(await stopped(good(), { PUBLIC_API_URL: '' })).toContain('PUBLIC_API_URL');
    expect(await stopped(good(), { PUBLIC_API_URL: 'http://script.example/exec' })).toContain('https');
    expect(asked).toEqual([]);
  });
});

describe('data of an earlier build', () => {
  it('is gone in the next one, whatever happens there', async () => {
    await pull();
    expect(readFileSync(file(), 'utf8')).toContain('SAMPLE10');
    await fellBack('cut');
    expect(readFileSync(file(), 'utf8')).not.toContain('SAMPLE');

    answers = [good()];
    asked = [];
    await pull();
    await pull({ BUILD_TOKEN: '' });
    expect(existsSync(file())).toBe(false);

    await pull();
    await stopped(example('wrong token').reply);
  });

  it('is gone also when the build stops because of its addresses', async () => {
    await pull();
    await expect(pull({ WORKERS_CI_BRANCH: 'main' })).rejects.toThrow('PUBLIC_API_URL');
    expect(existsSync(file())).toBe(false);
  });
});

describe('sample data (R-49)', () => {
  it('only with SITE_DATA_FIXTURE=1, passes the same check, and has the marker in every text', async () => {
    expect(await pull({ SITE_DATA_FIXTURE: '1' })).toBe('sample');
    expect(asked).toEqual([]);
    const { source, settings, reviews, settingsVersion } = saved();
    expect(source).toBe('sample');
    expect(reviews.length).toBeGreaterThan(0);
    const texts = [
      settingsVersion,
      ...settings.offers.auto.map((o: any) => o.label),
      ...settings.offers.codes.map((c: any) => c.code),
      ...reviews.flatMap((r: any) => [r.productSlug, r.text, r.displayName ?? r.text]),
    ];
    for (const text of texts) expect(text.toUpperCase()).toContain('TKSAMPLEDATA');
    expect(await pull({ SITE_DATA_FIXTURE: '0' })).toBe('sheet');
  });

  it('stops the build on Cloudflare, also on a preview', async () => {
    for (const WORKERS_CI_BRANCH of ['main', 'v2']) {
      await expect(pull({ SITE_DATA_FIXTURE: '1', WORKERS_CI_BRANCH })).rejects.toThrow('SITE_DATA_FIXTURE');
    }
  });
});

describe('the script itself', () => {
  // Run in a copy of the folders it needs, so the real generated file is not touched.
  const run = (env: object) => {
    const program = join(process.cwd(), 'scripts/pull-site-data.mjs');
    const { BUILD_TOKEN: _a, WORKERS_CI: _b, WORKERS_CI_BRANCH: _c, SITE_DATA_FIXTURE: _d, ...rest } = process.env;
    return spawnSync(process.execPath, [program, '--root', root], { encoding: 'utf8', timeout: 60_000, env: { ...rest, ...env } });
  };

  it('ends well without a token', () => {
    const r = run({});
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('defaults');
  });

  it('removes the old file and ends with 1 and a plain message when it must stop', () => {
    mkdirSync(dirname(file()), { recursive: true });
    writeFileSync(file(), '{}');
    const r = run({ BUILD_TOKEN: 'short' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('BUILD STOPPED');
    expect(r.stderr).not.toMatch(/short\b|\n\s+at /);
    expect(existsSync(file())).toBe(false);
  });
});
