/**
 * The only code that talks to the order script (LLD-05). One function per action; each gives back an
 * `ApiResult` and never throws. Nothing here writes to the page or the console. Only the event queue uses
 * browser storage, and it holds nothing personal.
 *
 * Money rule: only `ok: true` means the order is saved. On anything else show no payment details.
 *
 *   const key = newKey();                          // once per checkout; save it before sending
 *   // save the first-send time before the first createOrder with this key (LLD-04 §4a)
 *   const r = await createOrder(payload, key);     // can take 15 + 2 + 15 seconds
 *   if (r.ok) { drop the key; show the screen for r.data.status }
 *     // only status `Placed` may show payment, of r.data.total
 *   else keep the key, also when the customer edits the form
 *     // Retry shows only when error.retryable is true, and sends the same payload and key again
 *
 * An error `message` is plain text: show it with textContent or as a JSX child, never as HTML (R-34).
 */
import { flushEvents } from './api-events.ts';
import { checkReply, noReply, unhide, type BrowserAction } from './api-guards.ts';
import { apiUrl, envelope, post, type SendOptions } from './api-send.ts';
import type { ApiActions, ApiResult } from './types.ts';

export { logEvent } from './api-events.ts';

type Payload<A extends BrowserAction> = ApiActions[A]['payload'];
/** `null` when the browser could not make one: nothing is sent and the page offers WhatsApp. */
type Key = string | null;

const LOOKUP = [1000, 3000];
/** Once only: the script counts a wrong pair also when its answer gets lost, and five close the lookup (R-22). */
const ONCE = [1000];
const WRITE = [2000];
/** Time for one try, and the waits before each automatic retry (LLD-05 §3 and §5). */
const TIMES: Record<BrowserAction, [number, number[]]> = {
  'order.create': [15_000, WRITE],
  'order.claimPaid': [10_000, WRITE],
  'order.status': [10_000, ONCE],
  'order.payInfo': [10_000, LOOKUP],
  'request.create': [15_000, WRITE],
  'request.uploadPhoto': [30_000, WRITE],
  'review.create': [10_000, WRITE],
  'campaign.remaining': [8_000, LOOKUP],
};

/** 16 random bytes as 22 characters of base64url (R-10). `null` without a safe source of random bytes. */
export function newKey(): Key {
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
  } catch {
    return null;
  }
}

/** Ten digits, whatever stood in front or between. Anything else goes as typed, and is refused. */
const tidyPhone = (v: string): string =>
  /^(?:\+?91|0)?([6-9]\d{9})$/.exec(unhide(v).replace(/[\s-]/g, ''))?.[1] ?? v;
const tidyRef = (v: string): string => {
  const ref = unhide(v).trim().toUpperCase();
  return /^TK-\d{4,6}-[\dA-Z]{4}$/.test(ref) ? ref : v;
};

async function call<A extends BrowserAction>(
  action: A,
  payload: () => Payload<A>,
  opts: SendOptions = {},
  key?: Key,
): Promise<ApiResult<A>> {
  const url = opts.url ?? apiUrl();
  if (!url || key === null) return noReply('OFFLINE');
  let body: string;
  try {
    // Built once: every retry sends the same bytes, so the server knows the order again.
    body = envelope(action, payload(), opts, key);
  } catch {
    return noReply('OFFLINE');
  }
  const [ms, waits] = TIMES[action];
  for (let tries = 0; ; tries++) {
    const got = await post(url, body, ms);
    const result = typeof got === 'string' ? noReply(got) : checkReply(action, got.text);
    const again = !result.ok && ['OFFLINE', 'TIMEOUT', 'BAD_REPLY'].includes(result.error.code);
    if (!again) flushEvents(url);
    if (!again || tries === waits.length) return result;
    await new Promise((done) => setTimeout(done, waits[tries]));
  }
}

/** `ok: true` can be an order the server already had: `status` says which screen to show (LLD-04 §4a). */
export async function createOrder(
  payload: Payload<'order.create'>,
  key: Key,
  opts?: SendOptions,
): Promise<ApiResult<'order.create'>> {
  const shown = payload?.clientTotals?.total;
  const result = await call(
    'order.create',
    () => ({ ...payload, customer: { ...payload.customer, phone: tidyPhone(payload.customer.phone) } }),
    opts,
    key,
  );
  // The customer pays the total they saw, or nothing.
  return result.ok && result.data.total !== shown ? noReply('BAD_REPLY') : result;
}

/** An answer `Placed` means the claim was not saved. `Expired` and `Cancelled` get no thank-you (LLD-04 §4a). */
export const claimPaid = (payload: Payload<'order.claimPaid'>, opts?: SendOptions) =>
  call('order.claimPaid', () => payload, opts);

export const orderStatus = (payload: Payload<'order.status'>, opts?: SendOptions) =>
  call('order.status', () => ({ ...payload, ref: tidyRef(payload.ref), phone: tidyPhone(payload.phone) }), opts);

/** The amount only. Payee and UPI ID come from `SITE.upi` (R-05). */
export const payInfo = (payload: Payload<'order.payInfo'>, opts?: SendOptions) =>
  call('order.payInfo', () => payload, opts);

export const createRequest = (payload: Payload<'request.create'>, key: Key, opts?: SendOptions) =>
  call('request.create', () => ({ ...payload, contact: { ...payload.contact, phone: tidyPhone(payload.contact.phone) } }), opts, key);

/**
 * One photo of a request or a review. Send them one after the other, and first compare the number of
 * `uploadTokens` with the number of photos. `NOT_FOUND`: that photo goes to WhatsApp, without Retry.
 */
export const uploadPhoto = (payload: Payload<'request.uploadPhoto'>, opts?: SendOptions) =>
  call('request.uploadPhoto', () => payload, opts);

export const createReview = (payload: Payload<'review.create'>, key: Key, opts?: SendOptions) =>
  call('review.create', () => ({ ...payload, ref: tidyRef(payload.ref), phone: tidyPhone(payload.phone) }), opts, key);

/** On any error the page leaves the line out. */
export const campaignRemaining = (payload: Payload<'campaign.remaining'>, opts?: SendOptions) =>
  call('campaign.remaining', () => payload, opts);

/**
 * Did the server refuse in a way that proves nothing was saved? Then the page forgets when it first sent
 * the order with this key (LLD-04 §4a). The key itself stays until `ok: true`. `INVALID_FIELD` proves
 * nothing: the server checks the fields before it looks up the key, so an earlier order can exist.
 */
export function savedNothing(result: ApiResult<'order.create'>): boolean {
  return (
    !result.ok &&
    ['PRICE_CHANGED', 'UNAVAILABLE', 'QUOTE_REQUIRED', 'RATE_LIMITED'].includes(result.error.code)
  );
}
