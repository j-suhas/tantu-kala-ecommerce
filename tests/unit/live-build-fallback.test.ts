// R-49: a build of the live site while the Sheet does not answer. It may use the prices of the repository only when
// the live site has never had any from the Sheet. A small server on this computer is both the order script and the site.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTINGS } from '../../src/config/settings.mjs';
import { BuildStop } from '../../scripts/build-target.mjs';
import { GENERATED, pullSiteData } from '../../scripts/pull-site-data.mjs';
import { load } from '../contracts/load.mjs';

const TOKEN = 'FAKE-build-token-00001';
const example = (id: string) => load('site.export').cases.find((c: any) => c.id === id).reply;
type Page = { code: number; body?: unknown } | 'cut' | 'silent';

let server: Server;
let base: string;
const GOOGLE = 'https://script.google.com';
let page: Page;
let sheet: unknown; // 'cut', or what the order script says
let asked: string[];
beforeAll(async () => {
  server = createServer((req, res) => {
    asked.push(`${req.method} ${req.url!.replace(/\?.*/, '')}`);
    req.resume().on('end', () => {
      const answer: any = req.method === 'POST' ? (sheet === 'cut' ? 'cut' : { code: 200, body: sheet }) : page;
      if (answer === 'cut') return req.socket.destroy();
      if (answer === 'silent') return;
      res.statusCode = answer.code;
      res.end(typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body ?? ''));
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  // The live build takes only an address at Google: here the server above answers for it.
  const real = fetch;
  vi.stubGlobal('fetch', (url: string | URL, more?: RequestInit) => real(String(url).replace(GOOGLE, base), more));
});
afterAll(() => {
  vi.unstubAllGlobals();
  server.closeAllConnections();
  server.close();
});

let root: string;
let said: string[];
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'live-'));
  said = [];
  asked = [];
  sheet = 'cut';
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const file = () => join(root, GENERATED);
const build = (branch: string | null, over: object = {}, token: string | undefined = TOKEN) => {
  const api = (id: string) => `${GOOGLE}/macros/s/${id}-${'0'.repeat(20)}/exec`;
  const files = { PUBLIC_API_URL: api('FAKE'), PUBLIC_ORDER_WEBHOOK_URL: api('OLD'), PUBLIC_SITE_URL: base, ...over };
  const env = branch ? { WORKERS_CI: '1', WORKERS_CI_BRANCH: branch, BUILD_TOKEN: token } : { BUILD_TOKEN: TOKEN };
  return pullSiteData({ root, env, files, tryMs: 400, waitsMs: [1, 1], log: (line: string) => said.push(line) });
};
const stops = async (over = {}, token?: string) => {
  const error = await build('main', over, token).then(() => null, (e: Error) => e);
  expect(error, 'the build must stop').toBeInstanceOf(BuildStop);
  expect(existsSync(file())).toBe(false);
  for (const secret of [TOKEN, '127.0.0.1', '0'.repeat(20)]) expect(error!.message + said.join()).not.toContain(secret);
  return error!.message;
};
const online = (source: unknown) => ({ code: 200, body: { buildId: 'b1', settingsVersion: 'v', source, productCount: 3 } });

describe('main, and the Sheet does not answer', () => {
  it('no build token at Cloudflare: published prices stay, and before the first publish the build goes on', async () => {
    page = online('sheet');
    expect(await stops({}, '')).toMatch(/BUILD_TOKEN is not set/);
    page = { code: 404 };
    expect(await build('main', {}, '')).toBe('defaults');
    expect(asked).toEqual(['GET /build.json', 'GET /build.json']);
  });
  it('the live site has prices from the Sheet: the build stops, and says what to do', async () => {
    page = online('sheet');
    expect(await stops()).toMatch(/Sheet.*again.*Publish/s);
    expect(asked).toEqual([...Array(3).fill(`POST /macros/s/FAKE-${'0'.repeat(20)}/exec`), 'GET /build.json']);
  });
  it('the Sheet says "nothing published", but the live site has prices from it: stops too', async () => {
    sheet = example('try again');
    page = online('sheet');
    await stops();
  });
  it.each<[string, Page]>([
    ['no answer', 'cut'],
    ['no answer in time', 'silent'],
    ['a fault', { code: 500, body: 'x' }],
    ['a fault with good JSON', { ...online('fallback'), code: 503 }],
    ['refused', { code: 403, body: 'x' }],
    ['gone', { code: 410, body: 'x' }],
    ['another page', { code: 200, body: '<html>' }],
    ['null', { code: 200, body: 'null' }],
    ['a list', { code: 200, body: [] }],
    ['no source', { code: 200, body: { buildId: 'b1' } }],
    ['a source nobody knows', online('Sheet ')],
  ])('it cannot be seen what the live site has (%s): stops', async (_name, answer) => {
    page = answer;
    await stops();
  });
  it('no address of the site in the committed settings: stops, and names it', async () => {
    page = online('fallback');
    expect(await stops({ PUBLIC_SITE_URL: undefined })).toContain('PUBLIC_SITE_URL');
    expect(await stops({ PUBLIC_SITE_URL: 'my shop' })).toContain('PUBLIC_SITE_URL');
  });
  it.each<[string, Page]>([
    ['there is no such page yet', { code: 404, body: '<html>' }],
    ['it was built with the committed prices before', online('fallback')],
    ['it was never connected', online('defaults')],
    ['it has sample data by mistake', online('sample')],
  ])('the live site never had prices from the Sheet (%s): the committed ones go on', async (_name, answer) => {
    page = answer;
    expect(await build('main')).toBe('fallback');
    expect(JSON.parse(readFileSync(file(), 'utf8'))).toEqual({ settings: SETTINGS, reviews: [], settingsVersion: 'committed', source: 'fallback' });
    expect(said.join('\n')).toContain('WARNING');
  });
  it('the way out: the Sheet answers again, and nobody looks at the site', async () => {
    page = 'cut';
    sheet = example('settings and reviews');
    expect(await build('main')).toBe('sheet');
    expect(asked).toEqual([`POST /macros/s/FAKE-${'0'.repeat(20)}/exec`]);
  });
});

it('a laptop never looks at the live site', async () => {
  page = online('sheet');
  expect(await build(null)).toBe('fallback');
  expect(asked.filter((a) => a.startsWith('GET'))).toEqual([]);
});

it('a preview never looks at the live site', async () => {
  page = online('sheet');
  // Without a test script a preview has the defaults; its fallback is the one of the laptop.
  expect(await build('v2')).toBe('defaults');
  expect(asked).toEqual([]);
});
