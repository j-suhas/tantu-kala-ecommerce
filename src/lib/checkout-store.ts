/**
 * What the browser keeps during and after a checkout (LLD-04 §4a and §6). Names, phones, addresses and
 * notes stay in this tab (`sessionStorage`) and go when the order is saved. The record of the last order
 * holds nothing personal. No storage problem ever throws.
 */
import { newKey } from './api.ts';
import { checkReply } from './api-guards.ts';
import { clearBag, slot } from './bag.ts';
import { savedEvent, type CheckoutEvent } from './checkout-machine.ts';
import { LIMITS, type FormField } from './form-checks.ts';
import type { ApiActions, OrderStatus } from './types.ts';

type Order = ApiActions['order.create'];
export type Draft = Partial<Record<FormField, string>> & { giftWrap?: boolean };

interface Checkout {
  draft?: Draft;
  key?: string;
  payload?: Order['payload'];
  firstSent?: number;
}
/** `firstSent` is the time of this phone; `serverTime` is only for showing. Never compare the two. */
export type LastOrder = Order['data'] & { serverTime: string; firstSent: number };

const checkout = slot('sessionStorage', 'tk_checkout_v2');
const last = slot('localStorage', 'tk_last_order_v2');

const HOUR = 3_600_000;

const isObject = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);
function read(): Checkout {
  const v = checkout.get();
  return isObject(v) ? v : {};
}
const change = (more: Checkout): boolean => checkout.set({ ...read(), ...more });

/** What was typed so far, unchecked. */
export function readDraft(): Draft {
  const draft: any = read().draft ?? {};
  const out: Draft = {};
  for (const field of Object.keys(LIMITS) as FormField[])
    if (typeof draft[field] === 'string') out[field] = draft[field];
  if (draft.giftWrap === true) out.giftWrap = true;
  return out;
}
export const saveDraft = (draft: Draft): void => void change({ draft });

/** One key per checkout, until an order is saved. `null`: this browser cannot make one, so WhatsApp only. */
export function checkoutKey(): string | null {
  const { key } = read();
  if (typeof key === 'string' && /^[\w-]{22}$/.test(key)) return key;
  const made = newKey();
  if (made) change({ key: made });
  return made;
}

/**
 * Before every send. Keeps the payload and the time of the first send. Without a payload it gives the one
 * that was sent before, for Retry. `null`: there is nothing to send, or no key.
 */
export function startSending(
  payload: Order['payload'] | undefined,
  now: number,
): { key: string; payload: Order['payload'] } | null {
  const key = checkoutKey();
  const { firstSent, payload: before } = read();
  const send = payload ?? before;
  if (!key || !isObject(send)) return null;
  change({ payload: send, firstSent: Number.isFinite(firstSent) ? firstSent : now });
  // Read back, so that later changes to the form cannot reach it.
  return { key, payload: read().payload! };
}

/** The payload of an order that the server may have, though no confirmation came. */
export function pending(): Order['payload'] | null {
  const { payload, firstSent } = read();
  return isObject(payload) && Number.isFinite(firstSent) ? payload! : null;
}

/** `firstSent` after a refusal that proves nothing was saved, `payload` when it must be built again. */
export const forget = (part: 'firstSent' | 'payload'): void => void change({ [part]: undefined });

/** The one place that ends a checkout: keeps the record, then clears the details, the key and the bag. */
export function orderSaved(data: Order['data'], serverTime: string, now: number): LastOrder {
  const order = { ...data, serverTime, firstSent: read().firstSent ?? now };
  last.set(order);
  checkout.clear();
  clearBag();
  return order;
}

/** The last order of this phone, for 7 days. Its fields are checked like a reply of the server. */
export function lastOrder(now: number): LastOrder | null {
  const { serverTime, firstSent, ...data } = last.get() ?? {};
  const checked = checkReply('order.create', JSON.stringify({ ok: true, data, serverTime }));
  if (!checked.ok || !Number.isFinite(firstSent)) return null;
  if (now - firstSent > 7 * 24 * HOUR) {
    last.clear();
    return null;
  }
  return { ...checked.data, serverTime, firstSent };
}

/** After a claim, so that the next visit does not ask to pay again. */
export function saveStatus(status: OrderStatus): void {
  const order = last.get();
  if (isObject(order)) last.set({ ...order, status });
}

/**
 * May the pay screen show? Only when `open`. `late`: first sent more than 72 hours ago. `clock`: the phone
 * now says a time more than an hour before that, so the age is unknown.
 */
export function orderAge(firstSent: number, now: number): 'open' | 'late' | 'clock' {
  const age = now - firstSent;
  if (age > 72 * HOUR) return 'late';
  return age >= -HOUR ? 'open' : 'clock';
}

/** The event for this order: payment only for `Placed` and only while it is `open`. */
export function orderEvent(order: LastOrder, now: number): CheckoutEvent {
  const event = savedEvent(order.status);
  return event === 'placed' && orderAge(order.firstSent, now) !== 'open' ? 'tooOld' : event;
}
