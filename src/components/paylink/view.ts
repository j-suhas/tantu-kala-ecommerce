/** The rules and words of the payment link page, without the page around them. Payee and UPI ID are not here: they come from the shop's settings only (R-05). */
import { unhide } from '../../lib/api-guards';
import type { ApiResult } from '../../lib/types';

/** Lives in the memory of the page only: never in storage, an event, the console or a link (R-24). */
export interface Link {
  ref: string;
  payToken: string;
}
/** `none`: no trace of a payment link, as after a reload. `damaged`: a part of one, or an old `?ref=` address. */
export type Read = Link | 'none' | 'damaged';

const REF = /^TK-(?:\d{6}-[A-HJ-NP-Z2-9]{4}|\d{4}-[\dA-F]{4})$/;
const TOKEN = /^[\w-]{22}$/;

/** Whatever else stands in the address, such as an amount or a payee, is not looked at. */
export function readLink({ hash, search }: { hash: string; search: string }): Read {
  let behind = hash.slice(1);
  try {
    behind = decodeURIComponent(behind); // some apps write "&" as %26
  } catch {} // then it is damaged, or fine as it is
  const parts = new URLSearchParams(unhide(behind));
  // Copied by hand, the link can have the end of a sentence on it.
  const one = (name: string) => (parts.getAll(name).length === 1 ? parts.get(name)!.replace(/[\s.,;:!?)\]*~'"]+$/, '') : '');
  const [ref, payToken] = [one('ref'), one('t')];
  if (REF.test(ref) && TOKEN.test(payToken)) return { ref, payToken };
  const old = new URLSearchParams(search);
  return [parts, old].some((p) => p.has('ref') || p.has('t')) ? 'damaged' : 'none';
}

/** Only `pay` holds an amount, a link, a QR code, the UPI ID or something to copy for a payment. */
export type View = 'opening' | 'pay' | 'noUpi' | 'rest' | 'paid' | 'closed' | 'invalid' | 'none' | 'limit' | 'offline' | 'fault' | 'stuck';

/** `canPay`: the shop's settings hold a whole UPI ID and a name. */
export function viewOf(result: ApiResult<'order.payInfo'>, canPay: boolean): View {
  if (result.ok) return canPay ? 'pay' : 'noUpi';
  const { code, retryable } = result.error;
  switch (code) {
    case 'ALREADY_PAID':
      return 'paid';
    case 'CLOSED':
      return 'closed';
    case 'NOT_FOUND':
      return 'invalid';
    case 'RATE_LIMITED':
      return 'limit';
    case 'OFFLINE':
    case 'TIMEOUT':
      return 'offline';
    default:
      return retryable ? 'fault' : 'stuck';
  }
}

/** So long an answer counts as asked just now. */
export const FRESH = 60_000;
/** `asked`: when the question left, because the answer is as old as that. A clock that was set back proves nothing. */
export const isFresh = (asked: number, now: number): boolean => now >= asked && now - asked < FRESH;
/** After ten minutes the amount and the QR code may not stand on a page that nobody touches. */
export const isOld = (asked: number, now: number): boolean => !(now >= asked && now - asked < 600_000);

export const DONT = 'If you have already paid, or your app says pending, do not pay again. Message us.';
/** Heading, and the sentences under it. */
export const WORDS: Record<View, [title: string, text: string]> = {
  opening: ['Opening your payment link', 'This can take up to half a minute.'],
  pay: ['Pay for your order', 'This is the full total for your order. Check that the reference matches the one we sent you.'],
  noUpi: ['Pay for your order', `We can't show how to pay on this page just now. Message us and we will tell you. ${DONT}`],
  rest: ['This page was open for a while', `We took the amount off the page, because it may have changed since. ${DONT}`],
  // The script says the same for an order that is only being checked, so "is paid" would be too much.
  paid: ['Please do not pay again', 'We have this order as paid, or we are checking the payment. If you have not paid yet, or money left your account twice, message us.'],
  closed: ['This payment link has closed', 'Please do not pay. If you have already paid, send us a screenshot of the payment. If you still want the order, ask us for a new link.'],
  invalid: ['This payment link is not valid', 'Open the link again from our WhatsApp message, or ask us for a new one. Do not pay from a link you are unsure of.'],
  none: ['Please open your payment link again', `${DONT} This page forgets your order when you leave it or load it again. Open the link in our WhatsApp message once more.`],
  limit: ['Too many tries just now', 'We could not open this link. Wait 10 minutes and open it again from our WhatsApp message, or ask us for a new one.'],
  offline: ['We could not open the link just now', `Check your connection, then try again. Do not pay until the amount shows. ${DONT}`],
  fault: ['We could not open the link just now', `Something went wrong on our side. Try again, or message us. Do not pay until the amount shows. ${DONT}`],
  stuck: ['We cannot show the amount here', `Please do not pay from this page. Message us and we will help you. ${DONT}`],
};

/** The WhatsApp message. `ref`: only once our own script has said that this order belongs to this link. */
export function question(view: View, ref = ''): string {
  switch (view) {
    case 'pay':
      return `Hello, I have paid for order ${ref}. Can you check it?`;
    case 'noUpi':
      return `Hello, how can I pay for order ${ref}?`;
    case 'paid':
    case 'rest':
      return `Hello, I have a question about the payment for order ${ref}.`;
    case 'closed':
      return `Hello, the payment link for order ${ref} has closed. Can you help me?`;
    default:
      return `Hello, my payment link${ref && ` for order ${ref}`} does not open. Can you help me?`;
  }
}
