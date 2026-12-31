/** What the bag and checkout page says. Pure functions, so tests can feed them samples. */
import type { OrderProduct } from '../../lib/checkout-order';
import { checkField, checkPersonalisation } from '../../lib/form-checks';
import { activeCampaigns, arrivesAfterEnd, isPastCutoff } from '../../lib/campaign';
import { inr } from '../../lib/format';
import type { PricingSettings, Totals, TotalsFailure } from '../../lib/pricing';
import type { Campaign, CartLine } from '../../lib/types';

/** `stock` is there only for a piece that is counted. */
export type CheckoutProduct = OrderProduct & { image: string; stock?: number };

export interface Shop {
  mode: 'site' | 'whatsapp';
  products: CheckoutProduct[];
  settings: PricingSettings & { giftMessage: { maxLength: number } };
  /** The sentences about who receives the payment, or the owner's marker while that is not confirmed. */
  payee: string;
  /** What the owner still has to confirm about it, or nothing. */
  payeeMarker: string;
  /** The festivals the site shows, and the days a parcel may take: only for the warning in the bag. */
  festivals: Campaign[];
  parcelDays: number;
}

export interface Issue {
  text: string;
  /** Only "Remove" helps. */
  gone: boolean;
  /** The choices have to be made again on the page of the piece. */
  choices?: boolean;
}

/** The festival an order of now may miss, or none. It only warns: no total and no button depends on it. */
export function mayMiss({ festivals, parcelDays }: Pick<Shop, 'festivals' | 'parcelDays'>, now: number): Campaign | undefined {
  const next = activeCampaigns(festivals, now)[0]; // the one that still takes orders comes first
  return next && (isPastCutoff(next, now) || arrivesAfterEnd(next, parcelDays, now)) ? next : undefined;
}

export const bagLabel = (slug: string, products: CheckoutProduct[]): string =>
  products.find((p) => p.slug === slug)?.name ?? 'A piece from an older visit';

/** For each line why it cannot be ordered, or null. `refused`: slugs the server said are gone. */
export function lineIssues(lines: CartLine[], products: CheckoutProduct[], refused: string[]): (Issue | null)[] {
  return lines.map(({ slug, personalisation }) => {
    const p = products.find((x) => x.slug === slug);
    if (!p) return { gone: true, text: 'This piece is no longer in the shop. It is not in your total. Remove it to order.' };
    if (p.status === 'sold_out' || refused.includes(slug))
      return { gone: true, text: 'This piece sold out. It is not in your total. Remove it to order.' };
    const wanted = lines.reduce((n, l) => n + (l.slug === slug ? l.qty : 0), 0);
    if (p.stock !== undefined && wanted > p.stock)
      return { gone: false, text: `We have only ${p.stock} of this piece. Lower the quantity to order.` };
    const checked = checkPersonalisation(p.personalisation, personalisation);
    if (checked.ok) return null;
    return { gone: false, choices: true, text: Object.values(checked.errors).join(' ') };
  });
}

/** The line under the code field, or null when no code is in use. */
export function codeMessage(totals: Totals | TotalsFailure, settings: PricingSettings): { ok: boolean; text: string } | null {
  if (!totals.ok || !totals.codeResult) return null;
  const { code, status } = totals.codeResult;
  const no = (text: string) => ({ ok: false, text });
  switch (status) {
    case 'applied':
      return { ok: true, text: totals.discount ? `Code applied. You save ${inr(totals.discount)}.` : 'Code applied. Delivery is free.' };
    case 'not-better':
      return { ok: true, text: totals.offer ? 'Your current offer is better, so we kept it.' : 'This code saves nothing on this cart.' };
    case 'expired':
      return no('This code has ended.');
    case 'not-started':
      return no('This code has not started yet.');
    case 'below-minimum': {
      const min = settings.offers.codes.find((c) => c.code === code)?.minGoods ?? 0;
      const more = min - totals.itemsSubtotal;
      return no(more > 0 ? `This code needs ${inr(min)} of pieces. Add ${inr(more)} more.` : 'This code needs a larger cart.');
    }
    case 'no-full-price':
      return no('Codes work on full-price pieces only. Your sale prices stay.');
    default:
      return no("We don't know that code. Check the spelling.");
  }
}

/** How far the bar is, in percent. 100 is only for free delivery that is reached. */
export const progress = (goods: number, freeAbove: number): number =>
  Math.max(0, Math.min(99, Math.floor((goods * 100) / freeAbove)));

/** Would the customer read the same numbers? */
export const sameTotals = (a: Totals | TotalsFailure, b: Totals | TotalsFailure): boolean =>
  a.ok && b.ok && JSON.stringify(a) === JSON.stringify(b);

/** City and state from api.postalpincode.in. Anything that would not pass our own form is ignored. */
export function placeFrom(reply: any): { city: string; state: string } | null {
  const first = Array.isArray(reply) && reply[0]?.Status === 'Success' ? reply[0].PostOffice?.[0] : null;
  const city = checkField('city', first?.District);
  const state = checkField('state', first?.State);
  return city.ok && state.ok && city.value && state.value ? { city: city.value, state: state.value } : null;
}

/**
 * The pay screen does not come, so nothing is sent. `unsure`: there is an order without an answer. `kept`: the browser
 * stores her cart. `again`: that order is of this tab, so a new load has "Try again".
 */
export function loadAgainText(unsure: boolean, kept: boolean, again = unsure): string {
  const next = kept
    ? `Load the page again, then ${again ? 'press Try again.' : 'place the order. Your cart and details stay.'}`
    : 'Send it to us on WhatsApp. This browser would forget it with a new load.';
  return ` ${unsure ? "We don't know yet if your order reached us." : 'Nothing has been ordered yet.'} ${next}`;
}

/** The first sentence as a title, so without its full stop, and the rest. */
export function splitMessage(message: string): [string, string] {
  const end = message.indexOf('. ');
  return end < 0 ? [message.replace(/\.$/, ''), ''] : [message.slice(0, end), message.slice(end + 2)];
}

/**
 * The amount in a text as it stands on the page, in the digits of any script: a translated page can write them its own way.
 * Null when there is none, or more than one number.
 */
export function readAmount(text: string): number | null {
  const found = text.match(/\p{Nd}+(?:[.,'’٫٬\s]\p{Nd}+)*/gu);
  if (found?.length !== 1) return null;
  // The digits of a script stand one after the other, from 0 to 9.
  const digits = found[0].replace(/\p{Nd}/gu, (d) => {
    let n = 0;
    while (/\p{Nd}/u.test(String.fromCodePoint(d.codePointAt(0)! - n - 1))) n++;
    return String(n % 10);
  });
  // A last group of one or two is paise, one of three is thousands.
  const [, whole, part] = /^(.*?)(?:\D(\d{1,2}))?$/s.exec(digits)!;
  return Number(`${whole.replace(/\D/g, '')}.${part ?? 0}`);
}
