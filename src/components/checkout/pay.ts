/**
 * What the screens of a saved order may show at a moment, and their words (LLD-04 §4a). Pure functions: the page asks
 * again before every way to pay. Payee and UPI ID come only from the shop's settings (R-05).
 */
import { SITE } from '../../config/site.mjs';
import { next, type CheckoutState } from '../../lib/checkout-machine';
import { orderAge, orderEvent } from '../../lib/checkout-store';
import { inr } from '../../lib/format';
import type { ApiResult, ClientErrorCode, ErrorCode, OrderStatus, OrderTotals } from '../../lib/types';
import type { Order } from './record';

/** `late`: more than 72 hours old. `clock`: the clock of the phone was set back, so nobody knows. */
export type View = 'pay' | 'noUpi' | 'claiming' | 'unsaved' | 'claimed' | 'done' | 'expired' | 'cancelled' | 'late' | 'clock';

/** Without a whole UPI ID and a name there is no way to pay on the page. */
export const canPay = (upi = SITE.upi): boolean => /^[\w.-]{2,}@[A-Za-z][A-Za-z0-9.-]+$/.test(upi.vpa) && !!upi.payeeName.trim();

/** The one place for the name she sees (CX-10). `known`: the owner has confirmed it. */
export const payeeText = (known: boolean, { payeeName } = SITE.upi): string =>
  known ? `Payments are received by ${payeeName} on behalf of Tantu Kala. Your UPI app will not show the name Tantu Kala.` : `Your UPI app shows the name ${payeeName}, not Tantu Kala.`;

/** `sending`: "I've paid" is on its way from this page. Once she said it (`claimed`), nothing asks her to pay. Only `pay` holds a link, a QR code, the UPI ID or something to copy for a payment. */
export function viewOf(order: Order, now: number, claim: 'none' | 'sending', upi = SITE.upi): View {
  const event = orderEvent(order, now);
  if (event === 'expired' || event === 'cancelled') return event;
  if (event === 'claimed') return order.status === 'Payment claimed' ? 'claimed' : 'done';
  if (claim === 'sending') return 'claiming';
  if (order.claimed !== undefined) return 'unsaved';
  if (event === 'tooOld') return orderAge(order.firstSent, now) === 'clock' ? 'clock' : 'late';
  return canPay(upi) ? 'pay' : 'noUpi';
}

export interface Followed {
  order: Order;
  screen: CheckoutState;
  newer: string | null;
}
/**
 * The order on the page stays this one. Only its own record (`kept`, the last order in storage) moves it on, and never
 * back to paying: neither the status nor what she said goes. A record of another order is only named.
 */
export function follow(order: Order, kept: Order | null, now: number): Followed {
  const same = kept?.ref === order.ref;
  const moved = { ...order };
  if (same) {
    if (kept!.status !== 'Placed') moved.status = kept!.status;
    moved.claimed = kept!.claimed ?? order.claimed;
  }
  return { order: moved, screen: next('empty', orderEvent(moved, now)), newer: kept && !same ? kept.ref : null };
}

/**
 * Only a status other than `Placed` is an answer. The rest goes to the error log as a code. `unsure`: it may have been saved
 * all the same. That is so without an answer, and after a fault in the script, which can come after the writing.
 */
export function claimResult(result: ApiResult<'order.claimPaid'>): { status: OrderStatus } | { code: ErrorCode | ClientErrorCode; retry: boolean; unsure: boolean } {
  if (!result.ok) {
    const { code, retryable: retry } = result.error;
    return { code, retry, unsure: retry && code !== 'RATE_LIMITED' };
  }
  const { status } = result.data;
  return status === 'Placed' ? { code: 'BAD_REPLY', retry: true, unsure: true } : { status };
}

/** `own`: this page got the order itself. After a load it can be the order of another tab. */
export function titleOf(view: View, own: boolean): string {
  switch (view) {
    case 'pay':
    case 'noUpi':
      return own ? 'Your order is placed' : 'Your last order';
    case 'claiming':
      return 'Please wait a moment';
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
      return `We had no payment noted for it after 3 days. ${paid}`;
    case 'cancelled':
      return paid;
    default:
      return '';
  }
}

/** The WhatsApp message. It says "I paid" for a closed order only if she said so. */
export function question(view: View, { ref, total, claimed }: Order, said = claimed !== undefined): string {
  if (view === 'late' || view === 'clock') return `Hello, is order ${ref} still open?`;
  if (view === 'noUpi') return `Hello, how can I pay for order ${ref}?`;
  if (view === 'pay') return `Hello, I have paid ${inr(total)} for order ${ref}.`;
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
