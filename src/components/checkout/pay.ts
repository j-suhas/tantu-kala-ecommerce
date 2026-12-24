/**
 * What the screens of a saved order may show at a moment, and their words (LLD-04 §4a). Pure functions: the page asks
 * again before every way to pay. Payee and UPI ID come only from the shop's settings (R-05).
 */
import { SITE } from '../../config/site.mjs';
import { next, type CheckoutState } from '../../lib/checkout-machine';
import { orderAge, orderEvent, type LastOrder } from '../../lib/checkout-store';
import { inr } from '../../lib/format';
import type { ApiResult, ClientErrorCode, ErrorCode, OrderStatus, OrderTotals } from '../../lib/types';

/** `late`: more than 72 hours old. `clock`: the clock of the phone was set back, so nobody knows. */
export type View = 'pay' | 'noUpi' | 'claiming' | 'unsaved' | 'claimed' | 'done' | 'expired' | 'cancelled' | 'late' | 'clock';
/** What became of "I've paid": not tapped, on its way, or tapped without an answer that counts. */
export type Claim = 'none' | 'sending' | 'unsaved';

/** Without a whole UPI ID and a name there is no way to pay on the page. */
export const canPay = (upi = SITE.upi): boolean => /^[\w.-]{2,}@[A-Za-z][A-Za-z0-9.-]+$/.test(upi.vpa) && !!upi.payeeName.trim();

/** Only `pay` holds a link, a QR code, the UPI ID or something to copy for a payment. */
export function viewOf(order: LastOrder, now: number, claim: Claim, upi = SITE.upi): View {
  const event = orderEvent(order, now);
  if (event === 'expired' || event === 'cancelled') return event;
  if (event === 'claimed') return order.status === 'Payment claimed' ? 'claimed' : 'done';
  if (claim === 'sending') return 'claiming';
  if (event === 'tooOld') return orderAge(order.firstSent, now) === 'clock' ? 'clock' : 'late';
  if (claim === 'unsaved') return 'unsaved';
  return canPay(upi) ? 'pay' : 'noUpi';
}

export interface Followed {
  order: LastOrder;
  screen: CheckoutState;
  newer: string | null;
}
/**
 * The order on the page stays this one. Only its own record (`kept`, the last order in storage) moves it on, and never
 * back to paying. A record of another order is only named.
 */
export function follow(order: LastOrder, kept: LastOrder | null, now: number): Followed {
  const same = kept?.ref === order.ref;
  const moved = same && kept!.status !== 'Placed' ? { ...order, status: kept!.status } : order;
  return { order: moved, screen: next('empty', orderEvent(moved, now)), newer: kept && !same ? kept.ref : null };
}

/** Only a status other than `Placed` is an answer. The rest goes to the error log as a code. */
export function claimResult(result: ApiResult<'order.claimPaid'>): { status: OrderStatus } | { code: ErrorCode | ClientErrorCode; retry: boolean } {
  if (!result.ok) return { code: result.error.code, retry: result.error.retryable };
  const { status } = result.data;
  return status === 'Placed' ? { code: 'BAD_REPLY', retry: true } : { status };
}

/** `own`: this page got the order itself. After a load it can be the order of another tab. */
export function titleOf(view: View, own: boolean): string {
  switch (view) {
    case 'pay':
    case 'noUpi':
      return own ? 'Your order is placed' : 'An order from this phone is not paid yet';
    case 'claiming':
      return 'Telling us about your payment';
    case 'unsaved':
      return 'About your payment';
    case 'claimed':
      return "Thank you. We'll check your payment.";
    case 'done':
      return 'Thank you. Your order is with us.';
    case 'expired':
      return 'This order had closed';
    case 'cancelled':
      return 'This order was cancelled';
    case 'late':
      return 'This order is more than 3 days old';
    case 'clock':
      return "We can't tell how old this order is";
  }
}

/** The text under the heading of an order that cannot be paid here. Empty for the other screens. */
export function closedText(view: View, ref: string): string {
  const paid = `If you have paid, please don't pay again. Message us on WhatsApp with order ${ref} and a screenshot of the payment, and we'll check it and sort it out with you.`;
  switch (view) {
    case 'late':
    case 'clock':
      return `Please don't pay here now. Message us on WhatsApp with order ${ref}. We'll tell you if it is still open. If you have already paid, tell us that too.`;
    case 'expired':
      return `We had no payment for it after 3 days. ${paid}`;
    case 'cancelled':
      return paid;
    default:
      return '';
  }
}

/** The WhatsApp message. `said`: she tapped "I've paid" for this order. */
export function question(view: View, { ref, total }: LastOrder, said: boolean): string {
  if (view === 'late' || view === 'clock') return `Hello, is order ${ref} still open?`;
  if (view === 'noUpi') return `Hello, how can I pay for order ${ref}?`;
  const closed = view === 'expired' || view === 'cancelled';
  return `Hello, I have a question about order ${ref}.${closed && !said ? '' : ` I paid ${inr(total)}.`}`;
}

/** The rows above the total, from the message whose total the server took. None if they are of another total. */
export function amounts(sums: OrderTotals | undefined, total: number): [string, string][] {
  if (sums?.total !== total) return [];
  return [
    ['Pieces', inr(sums.itemsSubtotal)],
    ...(sums.discount ? [['Offer', `−${inr(sums.discount)}`] as [string, string]] : []),
    ['Delivery and packing', sums.delivery ? inr(sums.delivery) : 'Free'],
    ...(sums.wrapFee ? [['Gift wrap', inr(sums.wrapFee)] as [string, string]] : []),
  ];
}
