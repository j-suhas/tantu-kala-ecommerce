import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  activeCampaign,
  activeCampaigns,
  anyPieceGetsOffer,
  arrivesAfterEnd,
  campaignProblems,
  isPastCutoff,
  parseIndiaTime,
  timeLeft,
} from '../../src/lib/campaign';
import { CAMPAIGNS } from '../../src/config/campaigns.mjs';
import { SETTINGS } from '../../src/config/settings.mjs';
import { taxonomy } from '../../src/config/taxonomy.mjs';
import products from '../../src/data/products.json';
import type { Campaign } from '../../src/lib/types';

const fest: Campaign = {
  id: 'diwali-2027',
  name: 'Diwali 2027',
  occasionTag: 'occasion:diwali',
  startISO: '2027-10-01T00:00+05:30',
  cutoffISO: '2027-10-20T23:59+05:30',
  endISO: '2027-10-29T23:59+05:30',
  bannerText: 'Order by 20 Oct for Diwali',
};
const at = (text: string) => new Date(text).getTime();
const START = at('2027-10-01T00:00:00+05:30');
const CUTOFF = at('2027-10-20T23:59:00+05:30');
const END = at('2027-10-29T23:59:00+05:30');
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('parseIndiaTime', () => {
  it('reads a date and time written in India time', () => {
    expect(parseIndiaTime('2027-10-20T23:59+05:30')).toBe(Date.UTC(2027, 9, 20, 18, 29));
    expect(parseIndiaTime('2027-10-20T23:59:30+05:30')).toBe(Date.UTC(2027, 9, 20, 18, 29, 30));
  });

  it.each([
    '2027-10-20T23:59', // no offset: would mean a different moment on each phone
    '2027-10-20T23:59Z',
    '2027-10-20T23:59+00:00',
    '2027-10-20',
    '2027-10-20 23:59+05:30',
    '2027-02-30T10:00+05:30',
    '2027-13-01T10:00+05:30',
    '2027-10-20T24:00+05:30',
    '2027-10-20T10:60+05:30',
    '',
  ])('refuses %j', (text) => {
    expect(parseIndiaTime(text)).toBeNull();
  });

  it('refuses things that are not text', () => {
    expect(parseIndiaTime(undefined)).toBeNull();
    expect(parseIndiaTime(CUTOFF)).toBeNull();
  });
});

describe('which campaign is running', () => {
  const on = (now: number) => activeCampaign([fest], 'diwali', now);

  it.each([
    ['a minute before start', START - MIN, false],
    ['at the start', START, true],
    ['a minute after start', START + MIN, true],
    ['a minute before the cutoff', CUTOFF - MIN, true],
    ['at the cutoff', CUTOFF, true],
    ['a minute after the cutoff', CUTOFF + MIN, true],
    ['a minute before the end', END - MIN, true],
    ['at the end', END, false],
    ['a minute after the end', END + MIN, false],
  ])('%s', (_name, now, running) => {
    expect(on(now)).toBe(running ? fest : null);
  });

  it('takes a Date as well as milliseconds', () => {
    expect(activeCampaign([fest], 'diwali', new Date(START))).toBe(fest);
  });

  it('answers only for its own occasion', () => {
    expect(activeCampaign([fest], 'navratri', START)).toBeNull();
    expect(activeCampaign([], 'diwali', START)).toBeNull();
  });

  it('treats a campaign with an unreadable time as not running', () => {
    expect(activeCampaign([{ ...fest, cutoffISO: '2027-10-20T23:59' }], 'diwali', START)).toBeNull();
  });

  it('is not running when now is not a time', () => {
    expect(on(Number.NaN)).toBeNull();
  });

  it('lists every running campaign, the nearest open cutoff first, passed cutoffs last', () => {
    const later: Campaign = { ...fest, id: 'navratri-2027', occasionTag: 'occasion:navratri', cutoffISO: '2027-10-25T23:59+05:30' };
    const passed: Campaign = { ...fest, id: 'ganesh-2027', occasionTag: 'occasion:ganesh-chaturthi', cutoffISO: '2027-10-05T23:59+05:30' };
    const now = at('2027-10-10T12:00:00+05:30');
    expect(activeCampaigns([passed, later, fest], now).map((c) => c.id)).toEqual(['diwali-2027', 'navratri-2027', 'ganesh-2027']);
    expect(activeCampaigns([fest], START - MIN)).toEqual([]);
  });
});

describe('cutoff and time left', () => {
  it.each([
    ['a minute before the cutoff', CUTOFF - MIN, false],
    ['at the cutoff', CUTOFF, true],
    ['a minute after the cutoff', CUTOFF + MIN, true],
  ])('%s', (_name, now, past) => {
    expect(isPastCutoff(fest, now)).toBe(past);
  });

  it('counts whole days and hours, rounding down', () => {
    expect(timeLeft(fest, CUTOFF - 2 * DAY - 3 * HOUR - 59 * MIN)).toEqual({ days: 2, hours: 3 });
    expect(timeLeft(fest, CUTOFF - DAY)).toEqual({ days: 1, hours: 0 });
    expect(timeLeft(fest, CUTOFF - DAY + MIN)).toEqual({ days: 0, hours: 23 });
    expect(timeLeft(fest, CUTOFF - MIN)).toEqual({ days: 0, hours: 0 });
  });

  it('gives nothing from the cutoff on', () => {
    expect(timeLeft(fest, CUTOFF)).toBeNull();
    expect(timeLeft(fest, CUTOFF + MIN)).toBeNull();
  });

  it('gives no countdown and no open cutoff when the cutoff cannot be read', () => {
    expect(timeLeft({ cutoffISO: 'soon' }, START)).toBeNull();
    expect(isPastCutoff({ cutoffISO: 'soon' }, START)).toBe(true);
  });
});

describe('arrivesAfterEnd', () => {
  it.each([
    ['a minute early', END - 9 * DAY - MIN, false],
    ['exactly at the end', END - 9 * DAY, true],
    ['a minute late', END - 9 * DAY + MIN, true],
  ])('arrival %s', (_name, now, late) => {
    expect(arrivesAfterEnd(fest, 9, now)).toBe(late);
  });

  it('warns when it cannot tell', () => {
    expect(arrivesAfterEnd({ endISO: 'soon' }, 9, START)).toBe(true);
    expect(arrivesAfterEnd(fest, Number.NaN, START)).toBe(true);
  });
});

describe('a visitor in another time zone', () => {
  const before = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'America/Los_Angeles';
  });
  afterAll(() => {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  });

  it('sees the same moments', () => {
    expect(new Date(CUTOFF).getTimezoneOffset()).toBe(420); // the switch really happened
    expect(parseIndiaTime(fest.cutoffISO)).toBe(Date.UTC(2027, 9, 20, 18, 29));
    expect(isPastCutoff(fest, CUTOFF - MIN)).toBe(false);
    expect(isPastCutoff(fest, CUTOFF)).toBe(true);
    expect(activeCampaign([fest], 'diwali', START - MIN)).toBeNull();
    expect(activeCampaign([fest], 'diwali', START)).toBe(fest);
  });
});

describe('campaignProblems', () => {
  const problems = (list: unknown) => campaignProblems(list, { occasions: taxonomy.occasions });
  const one = (change: Record<string, unknown>) => problems([{ ...fest, ...change }]);

  it('accepts the empty list and a good entry', () => {
    expect(problems([])).toEqual([]);
    expect(problems([fest])).toEqual([]);
  });

  it('accepts a banner of exactly 80 characters, counting an emoji as one', () => {
    expect(one({ bannerText: 'x'.repeat(79) + '🪔' })).toEqual([]);
  });

  it.each<[string, Record<string, unknown>, RegExp]>([
    ['missing id', { id: undefined }, /id.*diwali-2027/],
    ['id with spaces', { id: 'Diwali 2027' }, /id.*diwali-2027/],
    ['missing name', { name: ' ' }, /name/],
    ['unknown occasion', { occasionTag: 'occasion:holi' }, /occasionTag.*occasion:diwali/],
    ['occasion without prefix', { occasionTag: 'diwali' }, /occasionTag.*occasion:diwali/],
    ['occasion any', { occasionTag: 'occasion:any' }, /occasionTag/],
    ['start without offset', { startISO: '2027-10-01T00:00' }, /startISO.*\+05:30/],
    ['cutoff as a date only', { cutoffISO: '2027-10-20' }, /cutoffISO.*\+05:30/],
    ['end that does not exist', { endISO: '2027-11-31T10:00+05:30' }, /endISO.*\+05:30/],
    ['cutoff not after start', { cutoffISO: fest.startISO }, /cutoffISO.*after startISO/],
    ['end not after cutoff', { endISO: fest.cutoffISO }, /endISO.*after cutoffISO/],
    ['banner too long', { bannerText: 'x'.repeat(81) }, /bannerText.*81.*80/],
    ['empty banner', { bannerText: '' }, /bannerText/],
    ['revenue target', { revenueTarget: 50000 }, /remove "revenueTarget".*public/],
    ['revenue target, nested and spelt otherwise', { notes: { revenue_target: 1 } }, /remove "revenue_target".*public/],
    ['unknown field', { capacity: 40 }, /remove "capacity"/],
  ])('%s', (_name, change, message) => {
    const found = one(change);
    expect(found.join('\n')).toMatch(message);
  });

  it('names the campaign in the message', () => {
    expect(one({ bannerText: '' })[0]).toContain('diwali-2027');
    expect(problems([{ ...fest, id: undefined }])[0]).toContain('number 1');
  });

  it('refuses a list that is not a list, and an entry that is not a group of fields', () => {
    expect(problems(undefined)[0]).toMatch(/\[\]/);
    expect(problems([null])[0]).toMatch(/number 1/);
  });

  it('refuses a repeated id', () => {
    const next: Campaign = { ...fest, startISO: '2028-10-01T00:00+05:30', cutoffISO: '2028-10-20T23:59+05:30', endISO: '2028-10-29T23:59+05:30' };
    expect(problems([fest, next]).join()).toMatch(/diwali-2027.*id.*already used/);
  });

  it('refuses two campaigns of one occasion that run at once', () => {
    const second = { ...fest, id: 'diwali-early', startISO: '2027-10-29T23:58+05:30', cutoffISO: '2027-11-02T23:59+05:30', endISO: '2027-11-05T23:59+05:30' };
    expect(problems([fest, second]).join()).toMatch(/diwali-early.*same time.*diwali-2027/);
  });

  it('allows the next one to start at the moment the first ends, and other occasions to overlap', () => {
    const next = { ...fest, id: 'diwali-late', startISO: fest.endISO, cutoffISO: '2027-11-02T23:59+05:30', endISO: '2027-11-05T23:59+05:30' };
    const other = { ...fest, id: 'navratri-2027', occasionTag: 'occasion:navratri' };
    expect(problems([fest, next, other])).toEqual([]);
  });
});

describe('the shipped campaign file', () => {
  const source = readFileSync(new URL('../../src/config/campaigns.mjs', import.meta.url), 'utf8');

  // Not "is empty": the shop team adds festivals to this file (docs/v2/guides/ADD-CONTENT.md).
  it('passes its own check, with whatever festivals are in it', () => {
    expect(campaignProblems(CAMPAIGNS, { occasions: taxonomy.occasions })).toEqual([]);
  });

  it('never holds a revenue target (THREATS R-21)', () => {
    expect(source).not.toMatch(/revenue[\s_-]*target/i);
  });

  it('keeps the word out of the browser library too', () => {
    const lib = readFileSync(new URL('../../src/lib/campaign.ts', import.meta.url), 'utf8');
    expect(lib).not.toContain('revenueTarget');
  });
});

// Delivery, offer and cart rules written here, so the cases below do not move when the shop changes its own.
const RULES: typeof SETTINGS = {
  ...SETTINGS,
  shipping: { standard: 89, freeAbove: 599 },
  offers: { auto: [{ minGoods: 500, percentOff: 20, label: 'x' }], codes: [] },
  cart: { bulkPitchQty: 10, quoteAboveQty: 25 },
};

describe('anyPieceGetsOffer', () => {
  const now = START;
  const piece = (extra: Record<string, unknown> = {}) => ({ slug: 'full', price: 300, status: 'available', ...extra });
  const settings = (change: Record<string, unknown> = {}) => ({ ...RULES, ...change }) as typeof RULES;
  const offers = (auto: unknown[]) => settings({ offers: { auto, codes: [] } });

  it('is false when every piece has its own discount', () => {
    const discounted = (products as any[]).map((p) => ({ ...p, discountPercent: 10 }));
    expect(anyPieceGetsOffer(discounted, RULES, now)).toBe(false);
  });

  it('is true with one full-price piece among discounted ones', () => {
    expect(anyPieceGetsOffer([piece({ slug: 'cut', discountPercent: 10 }), piece()], RULES, now)).toBe(true);
  });

  it('is false with no offers, and with nothing to sell', () => {
    expect(anyPieceGetsOffer([piece()], offers([]), now)).toBe(false);
    expect(anyPieceGetsOffer([], RULES, now)).toBe(false);
  });

  it.each([
    ['hidden', { status: 'hidden' }],
    ['sold out', { status: 'sold_out' }],
    ['without a price', { price: null }],
    ['quoted and never paid at checkout', { shippingClass: 'large' }],
  ])('ignores a full-price piece that is %s', (_name, extra) => {
    expect(anyPieceGetsOffer([piece(extra)], RULES, now)).toBe(false);
  });

  it('counts a cheap piece that reaches the minimum together with a dearer discounted one', () => {
    const list = [piece({ slug: 'cheap', price: 10 }), piece({ slug: 'dear', price: 900, discountPercent: 10 })];
    expect(anyPieceGetsOffer(list, RULES, now)).toBe(true);
  });

  it('is false when no payable order reaches the minimum', () => {
    expect(anyPieceGetsOffer([piece({ price: 10 })], RULES, now)).toBe(false);
  });

  it('works when an order may hold only one piece', () => {
    const single = settings({ cart: { bulkPitchQty: 1, quoteAboveQty: 1 } });
    expect(anyPieceGetsOffer([piece({ price: 700 })], single, now)).toBe(true);
    expect(anyPieceGetsOffer([piece({ price: 300 })], single, now)).toBe(false);
  });

  it('is false when the settings are ones the engine refuses', () => {
    expect(anyPieceGetsOffer([piece()], offers([{ minGoods: 500, percentOff: 200, label: 'x' }]), now)).toBe(false);
  });
});

describe('the build step', () => {
  // The content check runs in plain Node, which needs the file extension on every import.
  it('can load the library without a bundler', () => {
    const run = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', "const m = await import('./src/lib/campaign.ts'); process.stdout.write(typeof m.campaignProblems);"],
      { encoding: 'utf8', timeout: 60_000 },
    );
    expect(run.stdout).toBe('function');
  });
});

describe('anyPieceGetsOffer and stock', () => {
  const full = (extra: Record<string, unknown> = {}) => ({ slug: 'full', price: 300, status: 'available', ...extra });
  const offered = (list: Parameters<typeof anyPieceGetsOffer>[0], settings = RULES) => anyPieceGetsOffer(list, settings, START);

  it('is false when the only full-price piece cannot reach the minimum from stock', () => {
    expect(offered([full({ stock: 1 })])).toBe(false);
    expect(offered([full({ stock: 2 })])).toBe(true);
  });

  it('fills the order with other pieces, each within its own stock', () => {
    expect(offered([full({ stock: 1 }), full({ slug: 'second', stock: 1 })])).toBe(true);
    expect(offered([full({ stock: 1 }), full({ slug: 'cut', stock: 1, discountPercent: 10 })])).toBe(true);
    expect(offered([full({ price: 100, stock: 1 }), full({ slug: 'cut', price: 300, stock: 1, discountPercent: 10 })])).toBe(false);
  });

  it('never sells a piece with stock 0', () => {
    expect(offered([full({ stock: 0 })])).toBe(false);
    expect(offered([full({ price: 10 }), full({ slug: 'dear', price: 900, discountPercent: 10, stock: 0 })])).toBe(false);
  });

  it.each(['made_to_order', 'made-to-order'])('has no stock limit for %s', (status) => {
    expect(offered([full({ status, stock: 1 })])).toBe(true);
  });

  it.each([' Available ', '', undefined])('limits a piece with status %j, which the shop reads as available', (status) => {
    expect(offered([full({ status, stock: 1 })])).toBe(false);
  });

  it('also tries smaller orders, where a bigger one would lose free delivery and so the offer', () => {
    const list = [
      full({ price: 100, stock: 1 }),
      full({ slug: 'a', price: 444, discountPercent: 10, stock: 1 }), // 400
      full({ slug: 'b', price: 111, discountPercent: 10, stock: 1 }), // 100
    ];
    expect(offered(list)).toBe(true);
  });

  it('keeps to the engine limit for one line when an order may hold more', () => {
    const huge = { ...RULES, cart: { bulkPitchQty: 10, quoteAboveQty: 5000 } } as typeof RULES;
    expect(offered([full()], huge)).toBe(true);
    expect(offered([full({ price: 10 }), full({ slug: 'cut', price: 10, discountPercent: 10 })], huge)).toBe(true);
  });

  it('does not count a large piece towards the minimum', () => {
    expect(offered([full({ price: 10 }), full({ slug: 'large', price: 900, discountPercent: 10, shippingClass: 'large' })])).toBe(false);
  });
});

describe('campaignProblems, the list itself', () => {
  const problems = (list: unknown) => campaignProblems(list, { occasions: taxonomy.occasions });
  const next: Campaign = {
    ...fest,
    id: 'diwali-2028',
    startISO: '2028-10-01T00:00+05:30',
    cutoffISO: '2028-10-20T23:59+05:30',
    endISO: '2028-10-29T23:59+05:30',
  };

  it('accepts the newest campaign written first', () => {
    expect(problems([next, fest])).toEqual([]);
  });

  it('reports the hole a doubled comma leaves', () => {
    // eslint-disable-next-line no-sparse-arrays
    expect(problems([fest, , next]).join()).toMatch(/number 2.*two commas/);
    // eslint-disable-next-line no-sparse-arrays
    expect(problems([fest, ,]).join()).toMatch(/number 2.*two commas/);
  });

  it('starts every message with the file', () => {
    const all = [...problems(undefined), ...problems([null, { revenueTarget: 1 }, fest, fest])];
    expect(all.length).toBeGreaterThan(5);
    for (const message of all) expect(message.startsWith('src/config/campaigns.mjs: ')).toBe(true);
  });
});

describe('the example in campaigns.mjs', () => {
  const source = readFileSync(new URL('../../src/config/campaigns.mjs', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

  it('is a valid entry when copied as the file says', () => {
    expect(source).toContain('without the * at the start of each line');
    const example = source.split(' * Example:\n')[1].split(' *\n')[0].replace(/^ \*/gm, '');
    const list = new Function(`return [${example}];`)();
    expect(list).toHaveLength(1);
    expect(campaignProblems(list, { occasions: taxonomy.occasions })).toEqual([]);
  });
});
