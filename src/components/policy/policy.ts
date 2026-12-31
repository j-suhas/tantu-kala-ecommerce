// What the policy pages say from settings (L8-2). Pure, so tests can feed it fixtures.
import { inr } from '../../lib/format';

/** A fact from legal.mjs: its value, its "[OWNER: …]" marker while empty, or nothing when markers are off. */
export function fact(value: string, marker: string, markers: boolean): { text: string; owner: boolean } | null {
  const text = (value ?? '').trim();
  if (text) return { text, owner: false };
  return markers ? { text: marker, owner: true } : null;
}

const SELLER_FIELDS = [
  ['sellerName', 'Legal name of the seller', '[OWNER: legal name]'],
  ['sellerAddress', 'Address', '[OWNER: contact address]'],
  ['careEmail', 'Email', '[OWNER: customer care email]'],
  ['carePhone', 'Phone', '[OWNER: customer care phone]'],
  ['grievanceContact', 'Complaints contact', '[OWNER: who handles complaints: name, phone or email]'],
  ['grievanceTimes', 'Complaint reply times', '[OWNER: in how many days you reply to a complaint, and settle it]'],
] as const;

export function sellerRows(legal: Record<(typeof SELLER_FIELDS)[number][0], string>, markers: boolean) {
  return SELLER_FIELDS.flatMap(([key, label, marker]) => {
    const f = fact(legal[key], marker, markers);
    return f ? [{ label, ...f }] : [];
  });
}

/** The seller rows and their heading. No rows, no heading. */
export function sellerBlock(legal: Parameters<typeof sellerRows>[0], markers: boolean) {
  const rows = sellerRows(legal, markers);
  return { heading: rows.length ? 'Seller details' : null, rows };
}

/** '2026-12-26' -> '26 December 2026'. Anything else is shown as the owner typed it. */
export function policyDate(value: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  // 2026-02-31 would quietly become 3 March: a date that does not exist stays as typed.
  if (!d || Number.isNaN(d.getTime()) || !d.toISOString().startsWith(value)) return value;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export interface DeliveryAmounts { flat: number; freeAbove: number; wrap?: number }

export function deliveryLines({ flat, freeAbove, wrap }: DeliveryAmounts): string[] {
  const lines = [
    flat
      ? `Delivery and packing is ${inr(flat)} for each order.${freeAbove ? ` It is free when your pieces come to ${inr(freeAbove)} or more after any offer.` : ''}`
      : 'Delivery is free on every order.',
  ];
  if (wrap) lines.push(`Gift wrap is ${inr(wrap)} once for each order.`);
  return lines;
}
