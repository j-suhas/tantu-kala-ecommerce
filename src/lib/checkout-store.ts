/**
 * What the browser keeps during and after a checkout (LLD-04 §4a and §6). Names, phones, addresses and
 * notes stay in this tab (`sessionStorage`). They go when its order is saved: at once here, or as soon as this
 * tab hears or finds that another tab saved it. A draft that was never sent stays until the tab closes. Tabs
 * share one key, so that they do not order the same thing twice; only a tab that waits for an answer keeps its
 * own. This page also holds all of it itself: storage that fails halfway changes nothing here. No storage
 * problem ever throws.
 */
import { newKey } from './api.ts';
import { CREATE, checkWith } from './api-guards.ts';
import { getBag, keepInBag, lineKey, slot } from './bag.ts';
import { next, savedEvent, type BagEvent, type CheckoutEvent, type CheckoutState } from './checkout-machine.ts';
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
  /** Without a payload in storage when Retry makes no sense: only its key still counts. */
  sent?: Omit<Sent, 'payload'> & { payload?: Sent['payload'] };
  /** `sent` was refused. This page still knows the payload, for WhatsApp. */
  over?: boolean;
  /** The key of the last order that was saved in this tab. Not personal. */
  ended?: string;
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

/** Enough for Retry and for WhatsApp; the server checks the rest. */
function isPayload(v: any): v is Order['payload'] {
  const { items, customer, clientTotals } = isObject(v) ? v : {};
  return (
    Array.isArray(items) &&
    items.every((l) => isObject(l) && typeof l.slug === 'string' && Number.isInteger(l.qty)) &&
    typeof customer?.name === 'string' &&
    ['string', 'undefined'].includes(typeof customer.city) &&
    Number.isInteger(clientTotals?.total)
  );
}

/**
 * What this page holds. It is the truth, because storage can fail or be cleared while the page is open. But
 * two pages of one tab share `sessionStorage`, and the browser can bring an old page back with its memory (the
 * Back button). An order saved since then leaves another `ended` in storage: the old memory then goes.
 */
let page: Checkout | null = null;
/** After an order drafts are not kept until the customer enters the details again: a late one may still come. */
let closed = false;
/** The message on its way, or the last one. */
let flight: Sent | null = null;

function read(): Checkout {
  const v = checkout.get();
  const ended = isKey(v?.ended) ? v.ended : undefined;
  if (page && (!ended || ended === page.ended)) return page;
  if (page) closed = true;
  const sent = v?.sent;
  page = {
    draft: isObject(v?.draft) ? v.draft : undefined,
    sent: isKey(sent?.key)
      ? {
          key: sent.key,
          payload: isPayload(sent.payload) ? sent.payload : undefined,
          firstSent: timeOf(sent.firstSent),
        }
      : undefined,
    ended,
  };
  return page;
}
function change(more: Checkout): void {
  const { draft, sent, over, ended } = (page = { ...read(), ...more });
  const small = { ended, sent: sent && { key: sent.key, firstSent: sent.firstSent } };
  if (checkout.set({ ...small, draft, ...(!over && { sent }) })) return;
  // Full. An older draft may stay, but an older message may not: better none after a reload than the details
  // from before the last edit. Its key is small and still counts.
  if ('sent' in more) {
    checkout.clear();
    checkout.set(small);
  }
  checkout.reread();
}

/**
 * The browser brought this page back from its memory: take what a later page of this tab left. It runs by
 * itself on `pageshow`; the page still has to draw again, starting with `firstStep`.
 */
export function reread(): void {
  const v = checkout.get();
  if (v === undefined) return; // refused: what the page holds is all there is
  const before = page?.ended;
  page = null;
  if (v === null || read().ended !== before) closed = true;
}
if (typeof window !== 'undefined') window.addEventListener('pageshow', (e) => e.persisted && reread());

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
/** Ignored after an order was saved in this tab, until `checkoutKey()` (R-26). */
export function saveDraft(draft: Draft): void {
  read();
  if (!closed) change({ draft });
}

const finished = (key: string): boolean => !!shared()?.done.includes(key);

/** After an order: nothing of it stays in this tab but its key. */
function endCheckout(key?: string): void {
  closed = true;
  page = { ended: key };
  checkout.clear(); // first, so that there is room
  checkout.set(page);
  checkout.reread();
}
/** The same when another tab saved the order that this tab sent. */
function endIfSaved(): void {
  const { sent } = read();
  if (sent && finished(sent.key)) endCheckout(sent.key);
}
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => e.key === 'tk_checkout_key_v2' && endIfSaved());

/**
 * Call it when the customer enters the details. One key for the whole browser, until its order is saved or 24
 * hours after it was first sent. A tab that still waits for an answer keeps the key it sent. `null`: this
 * browser cannot make one, so WhatsApp only.
 */
export function checkoutKey(now = Date.now()): string | null {
  const { sent } = read();
  closed = false;
  if (sent?.firstSent !== undefined && !finished(sent.key)) return sent.key;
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
export function startSending(payload: Order['payload'] | undefined, now: number): Message | null {
  const { sent: before, over } = read();
  const send = payload ?? (over ? undefined : before?.payload);
  const key = payload ? checkoutKey(now) : before?.key;
  if (!key || !send) return null;
  const s = shared();
  const mine = s?.key === key ? s : null;
  const firstSent = (before?.key === key ? before.firstSent : undefined) ?? mine?.firstSent ?? now;
  // A copy, so that later changes to the form cannot reach it.
  flight = { key, payload: JSON.parse(JSON.stringify(send)), firstSent };
  change({ sent: flight, over: false });
  if (mine && mine.firstSent === undefined) share({ ...mine, firstSent });
  return { key, payload: flight.payload };
}

/** A message and the key it was sent with. */
export type Message = Pick<Sent, 'key' | 'payload'>;

/** The last message without a saved order, also a refused one: for WhatsApp. A load forgets one that Retry cannot help. */
export function lastSent(): Message | null {
  const { sent } = read();
  return sent?.payload && !finished(sent.key) ? { key: sent.key, payload: sent.payload } : null;
}

/** The message of an order that the server may have, though no confirmation came. */
export function pending(): Message | null {
  const { sent, over } = read();
  return over || sent?.firstSent === undefined ? null : lastSent();
}

/** `firstSent` after a refusal that proves nothing was saved, `payload` when Retry makes no sense. */
export function forget(part: 'firstSent' | 'payload'): void {
  const { sent } = read();
  if (!sent || sent.key !== flight?.key) return;
  if (part === 'payload') return change({ sent, over: true });
  change({ sent: { ...sent, firstSent: undefined } });
  const s = shared();
  if (s?.key === sent.key) share({ ...s, firstSent: undefined });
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
  // Not from storage: a later page of this tab may have changed that.
  const sent = flight;
  // This answer can be late: what this phone knows of the same order since then stays ("I've paid", a later status).
  const kept = last.get();
  const since = kept?.ref === data.ref && { claimed: kept.claimed, status: data.status === 'Placed' ? kept.status : data.status };
  const order = { ...data, serverTime, firstSent: sent?.firstSent ?? now, ...since };
  last.set(order, true); // never leave the amount of an older order behind
  flight = null;
  endCheckout(sent?.key);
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
  const checked = checkWith<'order.create'>(CREATE, JSON.stringify({ ok: true, data, serverTime }));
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

/**
 * What to show after a load, or after the browser brought the page back. A message without an answer comes
 * first: with an older order on the screen she could pay that one for this one. Then an order that can still be paid,
 * whatever is in the bag, unless a message without an answer is left whose text this tab does not have: then the
 * bag, for the same reason. Any other last order shows only when the bag is empty; `order` lets the bag link to it.
 */
export function firstStep(bag: BagEvent, now = Date.now()): { state: CheckoutState; order: LastOrder | null } {
  endIfSaved();
  const order = lastOrder(now);
  const event = order && orderEvent(order, now);
  const waiting = (read().sent?.firstSent ?? shared()?.firstSent) !== undefined;
  const showOrder = event === 'placed' ? !waiting : bag === 'bagEmpty';
  const first = pending() ? 'unfinished' : event && showOrder ? event : bag;
  return { state: next('empty', first), order };
}
