// L5-1: what the order status page says, and what it lets through.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkField } from '../../src/lib/form-checks';
import { checkReply } from '../../src/lib/api-guards';
import type { OrderStatus } from '../../src/lib/types';
import { COURIER_HOSTS, STATUS, courierLink, isOldRef, lastRef, problemOf, readPhone, readRef } from '../../src/components/status/view';
import { OTHER_PHONE, PHONE, load } from '../contracts/load.mjs';

const NEW = 'TK-000000-FAKA';
const OLD = 'TK-0000-FA4E';

describe('the reference', () => {
  it.each([
    [NEW, NEW],
    [' tk-000000-faka ', NEW],
    ['#TK-000000-FAKA', NEW],
    ['TK 000000 FAKA', NEW],
    ['TK000000FAKA', NEW],
    ['TK – 000000 — FAKA', NEW],
    ['TK\u2011000000\u2011FAKA', NEW],
    ['\u200eTK-000000-FAKA\u200f', NEW],
    ['TK-000000-FAKA.', NEW],
    ['*TK-000000-FAKA*', NEW],
    ['tk-0000-fa4e', OLD],
    ['TK0000FA4E', OLD],
    ['TK-0000-0000', 'TK-0000-0000'],
  ])('reads %j', (typed, ref) => expect(readRef(typed)).toEqual({ ok: true, value: ref }));

  it.each(['hello', 'TK', 'TK-000000', 'TK-00000-FAKA', 'TK-000000-FAKAX', 'RQ-000000-FAKA', PHONE, 'TK-000000-FAK<', `${NEW} ${NEW}`])(
    'does not guess %j',
    (typed) => expect(readRef(typed)).toEqual({ ok: false, message: 'Please check the reference. It looks like TK-000000-XXXX.' }),
  );
  it.each(['', '  ', '\u200e'])('asks for it when it is empty (%j)', (typed) =>
    expect(readRef(typed)).toEqual({ ok: false, message: 'Please enter your order reference.' }));

  it('knows a reference from before this shop', () => {
    expect([isOldRef(OLD), isOldRef(NEW)]).toEqual([true, false]);
  });
});

it('takes the same phones as the checkout', () => {
  const spaced = `${PHONE.slice(0, 5)} ${PHONE.slice(5)}`;
  const devanagari = PHONE.replace(/\d/g, (d) => String.fromCharCode(0x966 + Number(d)));
  const good = [PHONE, `+91${PHONE}`, `91${PHONE}`, `0${PHONE}`, spaced, `+91 ${spaced}`, `+91-${PHONE}`, ` ${PHONE} `, `\u202a${PHONE}\u202c`, `${PHONE}\t`];
  const bad = ['', ' ', '\u200e', '123', `${PHONE}1`, `5${PHONE.slice(1)}`, `+1${PHONE}`, `0091${PHONE}`, `${PHONE}/${OTHER_PHONE}`, `(${PHONE})`, devanagari, 'Sample phone', `91+${PHONE}`];
  for (const v of good) expect(readPhone(v), v).toEqual({ ok: true, value: PHONE });
  for (const v of [...good, ...bad]) {
    const [mine, theirs] = [readPhone(v), checkField('phone', v)];
    expect([mine.ok, mine.ok && mine.value], v).toEqual([theirs.ok, theirs.ok && theirs.value]);
  }
  for (const v of ['', ' ', '\u200e']) expect(readPhone(v)).toEqual(checkField('phone', ''));
});

describe('the link to the courier (R-48)', () => {
  it('has the same hosts as the order script', () => {
    const script = readFileSync('apps-script/Shipped.gs', 'utf8');
    const list = /COURIER_HOSTS_ = \[([^\]]+)\]/.exec(script)![1];
    expect([...COURIER_HOSTS].sort()).toEqual([...list.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort());
  });
  it('lets through a page of each host', () => {
    for (const host of COURIER_HOSTS)
      for (const path of ['', '/', '/track?no=SAMPLE000000IN', '/a/b#c']) expect(courierLink(`https://${host}${path}`)).toBe(`https://${host}${path}`);
  });
  const good = 'www.dtdc.com';
  it.each([
    undefined, '', `http://${good}/`, `//${good}/`, `https:/${good}/`, `HTTPS://${good}/`, `https://${good}x/`, 'https://courier.example/track/1',
    `https://${good}.courier.example/`, `https://${good}@courier.example/`, `https://a:b@${good}/`, `https://${good}:8443/`, `https://${good}./`,
    `https://x.${good}/`, 'https://dtdc.com/', `https://${good}\\@courier.example/`, `https://${good}?x=/`, `https://${good}#@courier.example/`,
    'https://www.dtdс.com/', `javascript:alert(1)//https://${good}/`, `data:text/html,https://${good}/`, ` https://${good}/`,
  ])('leaves out %j', (url) => expect(courierLink(url)).toBeUndefined());
});

describe('what the page says', () => {
  it('has words for every status of the contract, and no other', () => {
    const { given, reply } = load('order.status').cases[0];
    expect(given).toBeTruthy();
    for (const status of Object.keys(STATUS)) expect(checkReply('order.status', JSON.stringify({ ...reply, data: { ...reply.data, status } })).ok, status).toBe(true);
    expect(Object.keys(STATUS).sort()).toEqual(['Placed', 'Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired'].sort());
  });
  const words = (s: OrderStatus) => `${STATUS[s].title}. ${STATUS[s].text}`;

  it('never calls a claimed payment paid', () => {
    expect(words('Payment claimed')).toMatch(/checking/i);
    expect(words('Payment claimed')).not.toMatch(/received|we have your payment/i);
  });
  it('never tells someone that she has not paid', () => {
    for (const s of ['Placed', 'Payment claimed', 'Cancelled', 'Expired'] as const)
      expect(words(s), s).not.toMatch(/not paid|unpaid|without payment|did not pay|have not paid|not received/i);
    expect(words('Expired')).toMatch(/If you paid.*message us/);
    expect(words('Cancelled')).toMatch(/waiting for money back, message us/); // a refunded order is Cancelled too
  });
  it('promises no day', () => {
    for (const s of Object.keys(STATUS) as OrderStatus[]) expect(words(s), s).not.toMatch(/\d|\b(?:days?|soon|tomorrow|week)\b/i);
  });
  it('shows no steps for an order that is closed', () => {
    expect([STATUS.Cancelled.step, STATUS.Expired.step]).toEqual([undefined, undefined]);
    expect(['Placed', 'Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered'].map((s) => STATUS[s as OrderStatus].step)).toEqual([0, 1, 1, 2, 3, 4]);
  });
});

describe('an answer without a status', () => {
  const problem = (reply: object) => {
    const r = checkReply('order.status', JSON.stringify(reply));
    return r.ok ? 'ok' : problemOf(r.error);
  };
  const of = (id: string) => problem(load('order.status').cases.find((c: any) => c.id === id).reply);
  it('is the same for a wrong phone, a wrong reference and nonsense', () => {
    expect([of('wrong phone'), of('wrong reference'), of('not a reference at all')]).toEqual(['missing', 'missing', 'missing']);
  });
  it('is not "not found" when it may be a right pair', () => {
    expect(of('right details inside the block')).toBe('limit');
    expect(of('try again')).toBe('fault');
    expect(of('hidden field filled')).toBe('closed');
    expect(problem({ ok: false, error: { code: 'SERVER', message: 'Sample.', retryable: false } })).toBe('closed');
    expect(problem({ ok: 'no' })).toBe('fault');
    expect(['OFFLINE', 'TIMEOUT'].map((code) => problemOf({ code, retryable: true }))).toEqual(['offline', 'offline']);
  });
});


describe('the last order of this phone', () => {
  const NOW = Date.UTC(2026, 0, 10);
  const DAY = 86_400_000;
  const box = new Map<string, string>();
  const storage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
  beforeEach(() => {
    box.clear();
    vi.resetModules();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('sessionStorage', storage);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is the one the checkout kept, for as long as the checkout uses it', async () => {
    const store = await import('../../src/lib/checkout-store');
    store.orderSaved({ ref: NEW, total: 500, status: 'Placed', claimToken: 'A'.repeat(22) }, '2026-01-10T06:30:00.000Z', NOW);
    for (const later of [0, 6 * DAY, 7 * DAY, 7 * DAY + 1]) {
      // `lastOrder` takes an old one away, so the page asks first.
      const mine = lastRef(NOW + later);
      expect(mine, `${later}`).toBe(store.lastOrder(NOW + later)?.ref ?? '');
    }
    expect(lastRef(NOW)).toBe('');
  });
  it.each(['', 'null', '7', '"x"', '{', '{"ref":7,"firstSent":1}', '{"ref":"hello","firstSent":9e15}', `{"ref":"${NEW}"}`, `{"ref":"${NEW}","firstSent":"x"}`])(
    'is nothing when the storage holds %j',
    (text) => {
      box.set('tk_last_order_v2', text);
      expect(lastRef(NOW)).toBe('');
    },
  );
  it('is nothing when the storage is refused', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('refused'); } });
    expect(lastRef(NOW)).toBe('');
  });
});
