// PB-1, breaker: what the build lets through, and what it stops without need. Report: work/PB-1/tests/breaker.md.
// All findings are repaired, or accepted by the lead (B8, B9). Every address, token and number is made up.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { orderAddresses } from '../../scripts/build-target.mjs';
import { distProblems } from '../../scripts/check-dist.mjs';
import { GENERATED, pullSiteData } from '../../scripts/pull-site-data.mjs';
import { checkExport } from '../../scripts/site-export.mjs';
import { computeTotals } from '../../src/lib/pricing';
import { checkSettings } from '../../src/lib/settings-schema';
import { load } from '../contracts/load.mjs';

const TOKEN = 'FAKE-build-token-00001';
const good = () => structuredClone(load('site.export').cases[0].reply);
const goodSettings = () => good().data.settings;
const LIVE = 'https://script.google.com/macros/s/LIVE_example/exec';
const files = { PUBLIC_API_URL: LIVE, PUBLIC_ORDER_WEBHOOK_URL: LIVE };

let dir: string;
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'pb1b-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('PB1-B1: a commit number that looks like a phone number stops the build', () => {
  // Ten digits in a row that start with 6 to 9: about 1 commit in 65. Built from parts for check:pii.
  const sha = ['31bdacc678343df39592dad057c9bb', '64690', '00690'].join('');
  const look = (name: string, body: object, commit = sha) => {
    writeFileSync(join(dir, name), JSON.stringify(body));
    return distProblems({ dist: dir, env: { WORKERS_CI_BRANCH: 'main' }, files, commit });
  };
  it('the number is a possible commit', () => expect(sha).toMatch(/^[0-9a-f]{40}$/));
  it('as gitSha in /build.json', () => expect(look('build.json', { gitSha: sha })).toEqual([]));
  it('as build ID in /pricing.json', () => {
    const commit = ['ab', '64690', '00690', 'c'.repeat(28)].join('');
    expect(look('pricing.json', { buildId: commit.slice(0, 12) }, commit)).toEqual([]);
  });
  it('a phone number beside the commit, or inside a longer one, is still found', () => {
    const phone = ['98', '765', '43210'].join('');
    expect(look('build.json', { gitSha: sha, settingsVersion: phone })).toHaveLength(1);
    expect(look('build.json', { gitSha: sha, note: `Call ${phone}` })).toHaveLength(1);
    expect(look('build.json', { gitSha: `x${sha}` })).toHaveLength(1);
    expect(look('build.json', { gitSha: sha }, '')).toHaveLength(1);
  });
  it('a build ID somebody typed in gets no exception', () => {
    const PUBLIC_BUILD_ID = ['98', '765', '43210'].join('');
    writeFileSync(join(dir, 'build.json'), JSON.stringify({ buildId: PUBLIC_BUILD_ID }));
    expect(distProblems({ dist: dir, env: { WORKERS_CI_BRANCH: 'main', PUBLIC_BUILD_ID }, files, commit: sha })).toHaveLength(1);
  });
  it('a real phone number in the same files is still found', () => {
    expect(look('build.json', { gitSha: 'a'.repeat(40), settingsVersion: ['64690', '00690'].join('') })).toHaveLength(1);
  });
});

describe('PB1-B2: free delivery by accident (R-48 names "free delivery from ₹1")', () => {
  const settings = goodSettings();
  settings.shipping.freeAbove = 5; // 599 typed too short
  it('it is what the customer gets: a piece of ₹99 goes out for ₹99', () => {
    const totals = computeTotals({ lines: [{ slug: 'p', qty: 1 }], products: [{ slug: 'p', price: 99 }], settings, now: '2026-12-24T10:00:00Z' });
    expect(totals).toMatchObject({ ok: true, delivery: 0, total: 99 });
  });
  it('a limit below the delivery charge itself is refused', () => expect(checkSettings(settings).ok).toBe(false));
});

describe('PB1-B3: the token in a reply', () => {
  let server: Server;
  let url: string;
  let answer: RequestListener;
  beforeAll(async () => {
    server = createServer((req, res) => void req.resume().on('end', () => answer(req, res)));
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/exec`;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });
  const pull = async (change: (reply: any) => void) => {
    const reply = good();
    change(reply);
    answer = (_req, res) => res.end(JSON.stringify(reply));
    const said: string[] = [];
    const env = { BUILD_TOKEN: TOKEN, PUBLIC_API_URL: url };
    await pullSiteData({ root: dir, env, files: {}, tryMs: 2000, waitsMs: [1, 1], log: (l: string) => said.push(l) }).catch((e: Error) => said.push(e.message));
    let file = '';
    try {
      file = readFileSync(join(dir, GENERATED), 'utf8');
    } catch {
      // stopped: no file
    }
    return { said: said.join('\n'), file };
  };
  it('as settings version: not printed in the build output', async () => {
    expect((await pull((r) => (r.data.settingsVersion = TOKEN))).said).not.toContain(TOKEN);
  });
  it('as review text: not in the generated file', async () => {
    expect((await pull((r) => (r.data.reviews[0].text = TOKEN))).file).not.toContain(TOKEN);
  });
  it('written with codes, it is found too', async () => {
    answer = (_req, res) => res.end(JSON.stringify(good()).replace('Sample review text.', TOKEN.replace('F', '\\u0046')));
    const env = { BUILD_TOKEN: TOKEN, PUBLIC_API_URL: url };
    await expect(pullSiteData({ root: dir, env, files: {}, tryMs: 2000, waitsMs: [1, 1], log: () => {} })).rejects.toThrow('build token');
  });
  it('as a field name or an error text: stops, and is not repeated', async () => {
    for (const change of [(r: any) => (r.data[TOKEN] = 1), (r: any) => (r.data.settings[TOKEN] = 1), (r: any) => Object.assign(r, { ok: false, error: { code: TOKEN, message: TOKEN } })]) {
      const { said, file } = await pull(change);
      expect(said).not.toContain(TOKEN);
      expect(file).toBe('');
    }
  });
  it('a preview that got the token into dist/ is stopped at the end', () => {
    writeFileSync(join(dir, 'build.json'), JSON.stringify({ settingsVersion: TOKEN }));
    expect(distProblems({ dist: dir, env: { BUILD_TOKEN: TOKEN }, files })).toHaveLength(1);
  });
});

describe('PB1-B4: the live script written another way (R-43)', () => {
  const preview = (PREVIEW_API_URL: string) => ({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'v2', PREVIEW_API_URL });
  const ways = {
    'a line break in the middle': LIVE.replace('LIVE', 'LI\nVE'),
    'a percent sign code': LIVE.replace('LIVE', '%4CIVE'),
    'a detour with ..': LIVE.replace('/s/', '/s/x/../'),
  };
  it.each(Object.entries(ways))('%s: the browser goes to the live script', (_name, url) => {
    expect(decodeURIComponent(new URL(url).pathname)).toBe(new URL(LIVE).pathname);
  });
  const lastCheck = (url: string) => {
    writeFileSync(join(dir, 'a.js'), `fetch(${JSON.stringify(url)})`);
    return distProblems({ dist: dir, env: preview(url), files });
  };
  it('a percent sign code: a preview gets no address', () => expect(orderAddresses(preview(ways['a percent sign code']), files).api).toBe(''));
  it('a percent sign code: the last check sees it', () => expect(lastCheck(ways['a percent sign code'])).toHaveLength(1));
  it('the other two are stopped by both checks', () => {
    for (const name of ['a line break in the middle', 'a detour with ..'] as const) {
      expect([name, orderAddresses(preview(ways[name]), files).api, lastCheck(ways[name]).length]).toEqual([name, '', 1]);
    }
  });
  it.each([
    ['coded twice', LIVE.replace('LIVE', '%254CIVE')],
    ['a coded slash', LIVE.replace('/s/', '%2Fs%2F')],
    ['with a port and a host in capitals', LIVE.replace('script.google.com', 'SCRIPT.Google.com:443')],
    ['a coded detour', LIVE.replace('/s/', '/s/x%2F..%2F')],
    ['a broken code behind it', `${LIVE}/%`],
  ])('%s: no address either', (_name, url) => {
    expect(orderAddresses(preview(url), files).api).toBe('');
    expect(lastCheck(url)).toHaveLength(1);
  });
  it('the test script written that way still works, and passes the last check', () => {
    const url = 'https://script.google.com:443/macros/s/%54EST_example/exec';
    expect(orderAddresses(preview(url), files).api).toBe(url);
    expect(lastCheck(url)).toEqual([]);
  });
});

describe('PB1-B8: main without PREVIEW_API_URL', () => {
  // Accepted (lead): a build cannot know which script an address belongs to. The launch checklist does it.
  it('takes the committed address without comparing', () => {
    expect(orderAddresses({ WORKERS_CI_BRANCH: 'main' }, files)).toMatchObject({ place: 'main', api: LIVE });
  });
});

describe('PB1-B5: the last check and an unknown script in a coded address', () => {
  const OTHER = 'https://script.google.com/macros/s/NOBODY_KNOWS/exec';
  it.each([
    ['percent codes', encodeURIComponent(OTHER)],
    ['HTML codes', OTHER.replaceAll('/', '&#x2F;')],
    ['JavaScript codes', OTHER.replaceAll('/', '\\u002F')],
    ['with a port', OTHER.replace('.com', '.com:443')],
  ])('%s', (_name, text) => {
    mkdirSync(join(dir, 'x'));
    writeFileSync(join(dir, 'x/index.html'), text);
    expect(distProblems({ dist: dir, env: { WORKERS_CI_BRANCH: 'main' }, files })).toHaveLength(1);
  });
});

describe('PB1-B6: a phone or an address in disguise in a review (R-47)', () => {
  const [a, b, c] = ['98', '765', '43210'];
  const number = a + b + c;
  const local = (zero: number) => number.replace(/\d/g, (d) => String.fromCodePoint(zero + Number(d)));
  it.each([
    ['three groups', `${a}${b[0]} ${b.slice(1)}${c[0]} ${c.slice(1)}`],
    ['with a dot', `${a}${b}.${c}`],
    ['Marathi digits', local(0x966)],
    ['wide digits', local(0xff10)],
    ['a joiner between the digits', `${a}${b}\u200d${c}`],
    ['an email with a wide @', 'asha\uff20example.com'],
    ['an email with a joiner', ['asha\u200d', 'example.com'].join('@')],
  ])('%s stops the build', (_name, text) => {
    const { data } = good();
    data.reviews[0].text = `Lovely. ${text}`;
    expect(() => checkExport(data)).toThrow();
  });
});

describe('PB1-B6: normal sentences with numbers stay allowed', () => {
  it.each([
    'Bought 3 sets for 1,188 in 2026, all 12 arrived in 4 days.',
    'Paid 899 on 24.12.2026, came on 28/12/2026.',
    'Ordered 24-12-2026 at 10:30, delivered to 411001.',
    '10/10! 5 stars, 100% cotton, 7.5 cm wide.',
    'Order from 2025 and 2026: 8 rakhis, then 25 more.',
    'दिवाळीसाठी ५ राख्या घेतल्या, २०२६ मध्ये पुन्हा घेणार.',
    'I <3 it \u{1F468}\u200D\u{1F469}\u200D\u{1F467} 9/10',
  ])('%s', (text) => {
    const { data } = good();
    data.reviews[0].text = text;
    expect(checkExport(data).reviews[0].text).toBe(text);
  });
});

describe('PB1-B7: a label nobody can see, or that arrived damaged', () => {
  it.each([
    ['only a joiner', '\u200d'],
    ['only an accent', '\u0301'],
    ['a sign that could not be read', '10% off from \ufffd500'],
    ['half an emoji', '10% off \ud83d'],
    ['a joiner between Latin letters', '10% o\u200dff'],
  ])('%s is refused', (_name, label) => {
    const settings = goodSettings();
    settings.offers.auto[0].label = label;
    expect(checkSettings(settings).ok).toBe(false);
  });
});

it('PB1-B7: joiners that Marathi and family emoji need stay allowed in a label', () => {
  for (const label of ['\u0926\u0930\u094d\u200d\u092f\u093e 10%', '\u{1F468}\u200d\u{1F469}\u200d\u{1F467} 10%', 'दिवाळी \u2764\ufe0f 10%']) {
    const settings = goodSettings();
    settings.offers.auto[0].label = label;
    expect([label, checkSettings(settings).ok]).toEqual([label, true]);
  }
});

describe('held', () => {
  it('numbers in odd spelling: only a real whole number in range gets through', () => {
    const read = (spelling: string) => {
      const checked = checkSettings(JSON.parse(JSON.stringify(goodSettings()).replace('"standard":89', spelling)));
      return checked.ok ? JSON.stringify(checked.settings.shipping.standard) : 'refused';
    };
    expect(['8.9e1', '-0', '1e2'].map((n) => read(`"standard":${n}`))).toEqual(['89', '0', '100']);
    for (const n of ['1e400', '-1', '89.5', '"89"', '[89]', 'true', 'null', '{}', '501', '9007199254740993']) {
      expect([n, read(`"standard":${n}`)]).toEqual([n, 'refused']);
    }
    for (const name of ['Standard', 'standard\u200b', 'st\u0430ndard', 'standard ', '__proto__', 'constructor']) {
      expect([name, read(`"standard":89,"${name}":0`)]).toEqual([name, 'refused']);
    }
  });

  it('5,000 random settings that pass: the engine takes them, and never gives more than half off the goods', () => {
    let seed = 20261224;
    const upTo = (n: number) => (seed = (seed * 48271) % 2147483647) % (n + 1);
    let passed = 0;
    for (let i = 0; i < 5000; i++) {
      const settings: any = {
        shipping: { standard: upTo(520), freeAbove: upTo(10400) },
        giftWrap: { fee: upTo(520) },
        giftMessage: { maxLength: 500 },
        cart: { bulkPitchQty: upTo(30), quoteAboveQty: 20 + upTo(1000) },
        offers: {
          auto: Array.from({ length: upTo(2) }, () => ({ minGoods: upTo(3000), percentOff: upTo(54), label: 'x' })),
          codes: [upTo(1) ? { code: 'SAMPLE10', percentOff: upTo(54), minGoods: upTo(900) } : { code: 'SAMPLE10', freeDelivery: true }],
        },
      };
      if (!checkSettings(settings).ok) continue;
      passed++;
      const price = 1 + upTo(2000);
      const qty = 1 + upTo(9);
      const totals = computeTotals({ lines: [{ slug: 'p', qty }], products: [{ slug: 'p', price }], settings, code: 'SAMPLE10', giftWrap: true, now: '2026-12-24T10:00:00Z' });
      if (!totals.ok) throw new Error('the engine refuses what the check allows');
      if (totals.quoteOnly) continue;
      expect(totals.goods).toBeGreaterThanOrEqual((price * qty) / 2);
      expect(totals.total).toBe(totals.goods + totals.delivery + settings.giftWrap.fee);
      if (!totals.freeDelivery.reached) expect(totals.delivery).toBe(settings.shipping.standard);
    }
    expect(passed).toBeGreaterThan(1500);
  });

  it('500 reviews pass; one bad one among them stops and is named', () => {
    const { data } = good();
    data.reviews = Array.from({ length: 500 }, () => ({ ...data.reviews[0], text: 'x'.repeat(500) }));
    expect(checkExport(data).reviews).toHaveLength(500);
    data.reviews[321].rating = 0;
    expect(() => checkExport(data)).toThrow('review 322');
  });
});
