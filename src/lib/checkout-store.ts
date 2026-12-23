/**
 * What the browser keeps during and after a checkout (LLD-04 §4a and §6). Names, phones, addresses and
 * notes stay in this tab (`sessionStorage`) and go when the order is saved. The key is one for the whole
 * browser, so that two tabs cannot order the same thing twice; it says nothing about the customer. This page also
 * holds all of it itself: storage that fails halfway changes nothing here. No storage problem ever throws.
 */
import { newKey } from './api.ts';
import { checkReply } from './api-guards.ts';
import { getBag, keepInBag, lineKey, slot } from './bag.ts';
import { savedEvent, type CheckoutEvent } from './checkout-machine.ts';
import { LIMITS, cleanChoices, type FormField } from './form-checks.ts';
import type { ApiActions, CartLine, OrderStatus } from './types.ts';

type Order = ApiActions['order.create'];
export type Draft = Partial<Record<FormField, string>> & { giftWrap?: boolean };

/** The message that was sent, with its own key: Retry never uses a newer one. */
interface Sent {
  key: string;
  payload: Order['payload'];
  /** Missing after a refusal that proves nothing was saved. */
  firstSent?: number;
}
interface Checkout {
  draft?: Draft;
  sent?: Sent;
}
/** The key for the next new message, in every tab. `done`: the last keys whose order is saved. */
interface Shared {
  key: string;
  firstSent?: number;
  done: string[];
}
/** `firstSent` is the time of this phone; `serverTime` is only for showing. Never compare the two. */
export type LastOrder = Order['data'] & { serverTime: string; firstSent: number };

const checkout = slot('sessionStorage', 'tk_checkout_v2');
const keys = slot('localStorage', 'tk_checkout_key_v2');
const last = slot('localStorage', 'tk_last_order_v2');

const HOUR = 3_600_000;

const isObject = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);
const isKey = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{22}$/.test(v);
const timeOf = (v: unknown): number | undefined => (Number.isFinite(v) ? (v as number) : undefined);

/** What this tab holds. Storage is read once, after a page load; from then on this is the truth. */
let page: Checkout | null = null;
function read(): Checkout {
  if (page) return page;
  const v = checkout.get();
  const sent = v?.sent;
  page = {
    draft: isObject(v?.draft) ? v.draft : undefined,
    sent:
      isKey(sent?.key) && isObject(sent.payload)
        ? { key: sent.key, payload: sent.payload, firstSent: timeOf(sent.firstSent) }
        : undefined,
  };
  return page;
}
function change(more: Checkout): boolean {
  page = { ...read(), ...more };
  return checkout.set(page);
}

/** The shared key as this page last saw it, for when storage is empty or refuses. */
let held: Shared | null = null;
function shared(): Shared | null {
  const v = keys.get();
  if (isKey(v?.key))
    held = {
      key: v.key,
      firstSent: timeOf(v.firstSent) ?? (v.key === held?.key ? held?.firstSent : undefined),
      done: Array.isArray(v.done) ? v.done.filter(isKey) : [],
    };
  return held;
}
/** A new key that cannot be stored takes the old one away, so that no tab uses that again. */
function share(value: Shared): void {
  const isNew = value.key !== held?.key;
  held = value;
  if (!keys.set(value, isNew)) keys.reread(); // other tabs may still change it
}
function nextKey(done = shared()?.done ?? []): string | null {
  const key = newKey();
  if (key) share({ key, done });
  return key;
}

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

/**
 * One key for the whole browser, until its order is saved or 24 hours after it was first sent. `null`: this
 * browser cannot make one, so WhatsApp only.
 */
export function checkoutKey(now = Date.now()): string | null {
  const s = shared();
  return s && !(now - (s.firstSent ?? now) > 24 * HOUR) ? s.key : nextKey();
}

/**
 * Only after the customer says that this is another order than the one we may already have. A new key, and
 * the message that was sent is forgotten. What was typed stays.
 */
export function freshCheckout(): void {
  nextKey();
  change({ sent: undefined });
}

/**
 * Before every send. Keeps the payload, its key and the time of the first send. Without a payload it gives
 * the one that was sent before, for Retry. `null`: there is nothing to send, or no key.
 */
export function startSending(
  payload: Order['payload'] | undefined,
  now: number,
): { key: string; payload: Order['payload'] } | null {
  const before = read().sent;
  const key = payload ? checkoutKey(now) : before?.key;
  if (!key) return null;
  const s = shared();
  const mine = s?.key === key ? s : null;
  const firstSent = (before?.key === key ? before.firstSent : undefined) ?? mine?.firstSent ?? now;
  // A copy, so that later changes to the form cannot reach it.
  const sent: Sent = { key, payload: JSON.parse(JSON.stringify(payload ?? before!.payload)), firstSent };
  // Better nothing after a reload than the details from before the last edit.
  if (!change({ sent })) checkout.clear();
  if (mine && mine.firstSent === undefined) share({ ...mine, firstSent });
  return { key, payload: sent.payload };
}

/** The payload of an order that the server may have, though no confirmation came. */
export function pending(): Order['payload'] | null {
  const { sent } = read();
  return sent?.firstSent === undefined ? null : sent.payload;
}

/** `firstSent` after a refusal that proves nothing was saved, `payload` when Retry makes no sense. */
export function forget(part: 'firstSent' | 'payload'): void {
  const { sent } = read();
  if (part === 'payload') change({ sent: undefined });
  else if (sent) {
    change({ sent: { ...sent, firstSent: undefined } });
    const s = shared();
    if (s?.key === sent.key) share({ ...s, firstSent: undefined });
  }
}

/** Takes the pieces of an order out of the bag. What was added after it was sent stays. */
function takeOut(items: CartLine[]): void {
  const id = (l: CartLine) => lineKey({ ...l, personalisation: cleanChoices(l.personalisation) });
  const ordered = new Map<string, number>();
  for (const l of items) ordered.set(id(l), (ordered.get(id(l)) ?? 0) + l.qty);
  keepInBag(
    getBag().flatMap((l) => {
      const out = Math.min(l.qty, ordered.get(id(l)) ?? 0);
      ordered.set(id(l), (ordered.get(id(l)) ?? 0) - out);
      return l.qty > out ? [{ ...l, qty: l.qty - out }] : [];
    }),
  );
}

/** The one place that ends a checkout: keeps the record, then clears the details, the key and the ordered pieces. */
export function orderSaved(data: Order['data'], serverTime: string, now: number): LastOrder {
  const { sent } = read();
  const order = { ...data, serverTime, firstSent: sent?.firstSent ?? now };
  last.set(order, true); // never leave the amount of an older order behind
  page = {};
  checkout.clear();
  const s = shared();
  if (sent && s && !s.done.includes(sent.key)) {
    takeOut(sent.payload.items ?? []);
    const done = [...s.done, sent.key].slice(-5);
    if (s.key === sent.key) nextKey(done);
    else share({ ...s, done });
  }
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

/**
 * After a claim, so that the next visit does not ask to pay again. Another tab may have ordered since: only the
 * record of this order changes. When it cannot be written it goes, because no pay screen is better than paying twice.
 */
export function saveStatus(ref: string, status: OrderStatus): void {
  const order = last.get();
  if (order?.ref === ref) last.set({ ...order, status }, true);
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
