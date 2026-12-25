/** The rules and words of the order status page, without the page around them. */
import { unhide } from '../../lib/api-guards';
import type { Checked } from '../../lib/form-checks';
import type { OrderStatus } from '../../lib/types';

/** Any dash or space may stand between the parts, or none. A letter or digit is never changed or guessed. */
export function readRef(typed: string): Checked {
  const v = unhide(typed).replace(/[*_~]/g, '').trim().toUpperCase(); // WhatsApp writes bold as *TK-…*
  if (!v) return { ok: false, message: 'Please enter your order reference.' };
  const [, day, end] = /^#?TK[\s\p{Pd}]*(\d{6}|\d{4})[\s\p{Pd}]*([\dA-Z]{4})\.?$/u.exec(v) ?? [];
  return day ? { ok: true, value: `TK-${day}-${end}` } : { ok: false, message: 'Please check the reference. It looks like TK-000000-XXXX.' };
}

/** The rule of `checkField('phone')` in lib/form-checks, which brings the checks of the whole checkout along. A test compares the two. */
export function readPhone(typed: string): Checked {
  const v = unhide(typed).replace(/[\s-]/g, '');
  const digits = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(v)?.[1];
  if (digits) return { ok: true, value: digits };
  return { ok: false, message: v ? 'Please enter a 10-digit Indian mobile number, using 0 to 9. It starts with 6, 7, 8 or 9.' : 'Please enter your 10-digit mobile number.' };
}

/** From the shop before v2. The order script may not have that order. */
export const isOldRef = (ref: string): boolean => /^TK-\d{4}-/.test(ref);

/** The same list as COURIER_HOSTS_ in apps-script/Shipped.gs (R-48). A new courier is added in both. */
export const COURIER_HOSTS = ['www.indiapost.gov.in', 'www.dtdc.com', 'www.dtdc.in', 'www.delhivery.com', 'www.bluedart.com'];

/** The link, if it is https and leads to a courier we know. Compared as text: nothing may stand around the host. */
export const courierLink = (url = ''): string | undefined =>
  url.startsWith('https://') && COURIER_HOSTS.includes(url.slice(8).split('/')[0]) ? url : undefined;

export const STEPS = ['Order placed', 'Payment received', 'Being made', 'Shipped', 'Delivered'];

interface Words {
  title: string;
  text: string;
  /** Which of STEPS it is at. A closed order has none. */
  step?: number;
}
/** Only what the status says. `Placed`, `Expired` and `Cancelled` can belong to someone who has paid. */
export const STATUS: Record<OrderStatus, Words> = {
  Placed: {
    title: 'Waiting for payment',
    text: 'Your order is saved. We have not confirmed a payment for it yet. If you paid just now, it shows here after we check it.',
    step: 0,
  },
  'Payment claimed': {
    title: 'We are checking your payment',
    text: 'You told us you paid. We match it to your order before making starts.',
    step: 1,
  },
  Paid: { title: 'Payment received', text: 'Your pieces are made to order. Making has not started yet.', step: 1 },
  'In making': { title: 'Being made', text: 'Your pieces are being made by hand.', step: 2 },
  Shipped: { title: 'Shipped', text: 'Your parcel is on the way.', step: 3 },
  Delivered: { title: 'Delivered', text: 'We hope it is liked.', step: 4 },
  Cancelled: { title: 'Cancelled', text: 'This order was cancelled. If you did not expect this, or are still waiting for money back, message us.' },
  Expired: {
    title: 'This order is closed',
    text: 'It closed because we could not match a payment to it. If you paid, message us with your reference so we can look for it.',
  },
};

/** `missing`: no order with this pair. `closed`: asking again cannot help, though the pair may be right. */
export type Problem = 'missing' | 'limit' | 'offline' | 'fault' | 'closed';

export function problemOf(error: { code: string; retryable: boolean }): Problem {
  if (error.code === 'NOT_FOUND') return 'missing';
  if (error.code === 'RATE_LIMITED') return 'limit';
  if (!error.retryable) return 'closed';
  return error.code === 'OFFLINE' || error.code === 'TIMEOUT' ? 'offline' : 'fault';
}

/**
 * The reference of the last order of this phone, for the 7 days of `lastOrder` in lib/checkout-store. Not from there:
 * that file brings the whole bag and checkout along. Storage can hold anything, so it is checked like typed text.
 */
export function lastRef(now: number): string {
  try {
    const { ref, firstSent } = JSON.parse(localStorage.getItem('tk_last_order_v2')!);
    const read = readRef(ref);
    return read.ok && now - firstSent <= 7 * 86_400_000 ? read.value! : '';
  } catch {
    return '';
  }
}
