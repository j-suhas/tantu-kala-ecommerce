/**
 * Which screen the checkout shows, as a pure function (LLD-04 §2 and §4a). An event that does not fit
 * leaves the state as it is, so a second "Place order" while the first is on its way does nothing.
 * Only the state `placed` may show payment.
 */
import type { OrderStatus } from './types.ts';

const ARROWS = {
  empty: {
    bagReady: 'cart',
    bagQuote: 'quoteOnly',
    unfinished: 'placeFailed',
    // The last order of this phone, on a later visit.
    placed: 'placed',
    claimed: 'paymentClaimed',
    expired: 'expired',
    cancelled: 'cancelled',
    tooOld: 'closed',
  },
  cart: { bagEmpty: 'empty', bagQuote: 'quoteOnly', continue: 'details', unfinished: 'placeFailed' },
  quoteOnly: { bagEmpty: 'empty', bagReady: 'cart', unfinished: 'placeFailed' },
  details: { bagEmpty: 'empty', bagQuote: 'quoteOnly', back: 'cart', place: 'placing' },
  placing: {
    fixForm: 'details',
    fixBag: 'cart',
    needsQuote: 'quoteOnly',
    failed: 'placeFailed',
    placed: 'placed',
    claimed: 'paymentClaimed',
    expired: 'expired',
    cancelled: 'cancelled',
    tooOld: 'closed',
  },
  placeFailed: { retry: 'placing', back: 'details' },
  placed: { claimed: 'paymentClaimed', expired: 'expired', cancelled: 'cancelled', tooOld: 'closed' },
  paymentClaimed: { newOrder: 'empty' },
  /** Not paid for more than 3 days: WhatsApp only. */
  closed: { newOrder: 'empty' },
  expired: { newOrder: 'empty' },
  cancelled: { newOrder: 'empty' },
} as const;

type KeysOfUnion<T> = T extends unknown ? keyof T : never;
export type CheckoutState = keyof typeof ARROWS;
/** `unfinished`: the page was loaded again while an order was on its way (`pending()` in checkout-store.ts). */
export type CheckoutEvent = KeysOfUnion<(typeof ARROWS)[CheckoutState]>;

export const STATES = Object.keys(ARROWS) as CheckoutState[];
export const EVENTS = [...new Set(Object.values(ARROWS).flatMap((a) => Object.keys(a)))] as CheckoutEvent[];

export function next(state: CheckoutState, event: CheckoutEvent): CheckoutState {
  const arrows: Partial<Record<CheckoutEvent, CheckoutState>> = ARROWS[state];
  return (EVENTS.includes(event) && arrows[event]) || state;
}

/** The event for an order the server has, by its status. */
export function savedEvent(status: OrderStatus): CheckoutEvent {
  if (status === 'Placed') return 'placed';
  if (status === 'Expired') return 'expired';
  return status === 'Cancelled' ? 'cancelled' : 'claimed';
}
