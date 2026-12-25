// Shared by the specs of the cart, the checkout and the payment. Fixture pieces and prices are samples of our own; the shop's real pieces are only
// ever picked by what they are, from the data of the page itself.
import { FAKE } from '../playwright.config.mjs';

export const id = (page, name) => page.getByTestId(name);
export const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
export const WHO = {
  name: 'Sample Customer', phone: '9000000001', address: '12 Sample Lane, Sample Area', pincode: '411038',
  note: 'Sample note text', giftMessage: 'Sample gift words',
};
const base = { discountPercent: 0, shippingClass: 'standard', personalisation: [], status: 'available', image: '/apple-touch-icon.png' };
export const FIX = {
  products: [
    { ...base, slug: 'full-500', name: 'Sample piece A', price: 500 },
    { ...base, slug: 'full-200', name: 'Sample piece B', price: 200 },
    { ...base, slug: 'sale-200', name: 'Sample sale piece', price: 200, discountPercent: 10 },
    { ...base, slug: 'full-1000', name: 'Sample piece with a long name that needs two or three lines on a phone', price: 1000 },
    { ...base, slug: 'two-left', name: 'Sample piece, two left', price: 100, stock: 2 },
    { ...base, slug: 'sold', name: 'Sample piece C', price: 100, status: 'sold_out' },
    { ...base, slug: 'big', name: 'Sample large piece', price: 900, shippingClass: 'large' },
    {
      ...base, slug: 'own', name: 'Sample piece with choices', price: 300,
      personalisation: [
        { id: 'initials', label: 'Initials', type: 'text', maxLength: 3 },
        { id: 'colour', label: 'Colour', type: 'choice', options: ['Red', 'Blue'] },
      ],
    },
  ],
  settings: {
    shipping: { standard: 89, freeAbove: 599 },
    giftWrap: { fee: 30 },
    giftMessage: { maxLength: 500 },
    cart: { bulkPitchQty: 10, quoteAboveQty: 25 },
    offers: {
      auto: [{ minGoods: 500, percentOff: 20, label: '20% off full-price pieces, on orders of ₹500 or more' }],
      codes: [
        { code: 'SAMPLE30', percentOff: 30 },
        { code: 'SAMPLE5', percentOff: 5 },
        { code: 'SAMPLESHIP', freeDelivery: true },
        { code: 'SAMPLEBIG', percentOff: 40, minGoods: 5000 },
        { code: 'SAMPLEOLD', percentOff: 40, validUntil: '2026-01-01' },
      ],
    },
  },
};

const india = (days) => `${new Date(Date.now() + days * 864e5 + 5.5 * 36e5).toISOString().slice(0, 19)}+05:30`;
/** A festival that runs now and whose order date has passed. */
export const festival = (own = {}) => ({
  id: 'sample', name: 'Sample festival', occasionTag: 'occasion:sample', bannerText: 'Sample',
  startISO: india(-10), cutoffISO: india(-1), endISO: india(20), ...own,
});
export { india };

/** Is the element inside the part of the screen that can be seen now? */
export const inView = (locator) =>
  locator.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { top: Math.round(b.top), bottom: Math.round(b.bottom), vh: innerHeight, seen: b.top < innerHeight && b.bottom > 0 };
  });

const decode = (s) =>
  s.replace(/&(?:quot|#34);/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&(?:amp|#38);/g, '&');
const encode = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** Nothing leaves this computer: the pincode service is a stub and every other address is refused. */
export async function closeNetwork(page, pin = { city: 'Sample City', state: 'Sample State' }) {
  const out = [];
  await page.route(/^https?:\/\/(?!localhost)/, (route) => {
    const url = route.request().url();
    out.push(url);
    if (!url.startsWith('https://api.postalpincode.in/') || pin === 'down') return route.abort();
    if (pin === 'unknown') return route.fulfill({ json: [{ Status: 'Error', PostOffice: null }] });
    return route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: pin.city, State: pin.state }] }] });
  });
  return out;
}

/** /cart/ with the sample pieces and settings in place of the shop's own. */
export async function useFixture(page, change = (shop) => shop) {
  await page.route('**/cart/', async (route) => {
    const res = await route.fetch();
    const html = (await res.text()).replace(/data-shop="([^"]*)"/, (_, json) => {
      const shop = change({ ...JSON.parse(decode(json)), ...structuredClone(FIX) });
      return `data-shop="${encode(JSON.stringify(shop))}"`;
    });
    await route.fulfill({ response: res, body: html });
  });
}

/** The bag before the first page of this tab; later loads keep what the page made of it. */
export const putBag = (page, lines) =>
  page.addInitScript((l) => {
    if (!sessionStorage.getItem('test-bag')) localStorage.setItem('tk_cart_v2', JSON.stringify(l));
    sessionStorage.setItem('test-bag', '1');
  }, lines);

export async function openBag(page, lines, change) {
  await useFixture(page, change);
  await putBag(page, lines);
  await page.goto('/cart/');
}

export async function fill(page, who = WHO) {
  for (const [field, value] of Object.entries(who)) await page.getByTestId(`field-${field}`).fill(value);
}

/** An answer that waits until the test lets it go: `{ ...reply, until: hold.until }`, then `hold.release()`. */
export function holdAnswer() {
  let release;
  const until = new Promise((r) => (release = r));
  return { until, release };
}
/** Answers in place of the order script. One reply for each request; the last one repeats. Gives what was sent. */
export async function answer(page, ...replies) {
  const sent = [];
  await page.route(`${FAKE}/exec`, async (route) => {
    const body = JSON.parse(route.request().postData());
    if (body.action !== 'order.create') return route.abort();
    sent.push(body);
    const next = replies[Math.min(sent.length, replies.length) - 1];
    const reply = typeof next === 'function' ? next(body) : next;
    if (reply === 'offline') return route.abort();
    const { wait, until, ...json } = reply;
    await until;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    await route.fulfill({ json: { serverTime: new Date().toISOString(), ...json } }).catch(() => {}); // the page may be gone
  });
  return sent;
}
export const TOKEN = 'FAKE-claim-token-00001';
export const saved = (status = 'Placed') => ({ payload }) => ({
  ok: true, data: { ref: 'TK-000000-FAKA', total: payload.clientTotals.total, status, claimToken: TOKEN },
});
export const NO = (error) => ({ ok: false, error });

export const storage = (page) => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
export const sheet = async (request) => (await request.get(`${FAKE}/api/state`)).json();
export const reset = (request) => request.post(`${FAKE}/__reset`);

/** The shop's real pieces that anybody can order, from the page. */
export async function openPieces(request) {
  const html = await (await request.get('/cart/')).text();
  const shop = JSON.parse(decode(/data-shop="([^"]*)"/.exec(html)[1]));
  return {
    settings: shop.settings,
    pieces: shop.products.filter((p) => p.status !== 'sold_out' && p.stock === undefined && p.shippingClass === 'standard' && !p.personalisation.length),
  };
}
