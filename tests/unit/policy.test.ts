// L8-2: what the policy pages say, decided by pure functions (markers, seller rows, delivery amounts).
import { describe, expect, it } from 'vitest';
import { deliveryLines, fact, policyDate, sellerBlock, sellerRows } from '../../src/components/policy/policy';
import { LEGAL } from '../../src/config/legal.mjs';
import { SITE } from '../../src/config/site.mjs';

const EMPTY = {
  sellerName: '', sellerAddress: '', careEmail: '', carePhone: '',
  grievanceContact: '', grievanceTimes: '', updatedOn: '',
};
const FILLED = {
  ...EMPTY,
  sellerName: 'Fixture Seller', sellerAddress: '1 Fixture Road', careEmail: 'fixture-care-address',
  carePhone: '+91 00000 00000', grievanceContact: 'Fixture Person', grievanceTimes: 'Fixture times',
};

describe('one fact from legal.mjs', () => {
  it('is its value when filled', () => {
    expect(fact('  Fixture ', '[OWNER: x]', true)).toEqual({ text: 'Fixture', owner: false });
    expect(fact('Fixture', '[OWNER: x]', false)).toEqual({ text: 'Fixture', owner: false });
  });
  it('is its marker when empty and markers are on', () => {
    expect(fact('  ', '[OWNER: x]', true)).toEqual({ text: '[OWNER: x]', owner: true });
  });
  it('is nothing when empty and markers are off', () => {
    expect(fact('', '[OWNER: x]', false)).toBeNull();
  });
});

describe('seller rows', () => {
  it('has a marker for every empty value', () => {
    const rows = sellerRows(EMPTY, true);
    expect(rows.map((r) => r.label)).toEqual([
      'Legal name of the seller', 'Address', 'Email', 'Phone', 'Complaints contact', 'Complaint reply times',
    ]);
    for (const r of rows) {
      expect(r.owner).toBe(true);
      expect(r.text).toMatch(/^\[OWNER: .+\]$/);
    }
  });
  it('shows every filled value and no marker', () => {
    const rows = sellerRows(FILLED, true);
    expect(rows.map((r) => r.text)).toEqual(Object.values(FILLED).slice(0, 6));
    expect(rows.some((r) => r.owner)).toBe(false);
  });
  it('drops empty rows when markers are off', () => {
    expect(sellerRows(EMPTY, false)).toEqual([]);
    expect(sellerRows({ ...EMPTY, careEmail: 'fixture-care-address' }, false).map((r) => r.label)).toEqual(['Email']);
  });
  it('has no heading when markers are off and everything is empty', () => {
    expect(sellerBlock(EMPTY, false)).toEqual({ heading: null, rows: [] });
    expect(sellerBlock(EMPTY, true).heading).toBe('Seller details');
  });
  it('knows every seller field in legal.mjs', () => {
    for (const k of Object.keys(EMPTY)) expect(LEGAL, k).toHaveProperty(k);
  });
});

describe('last updated date', () => {
  it('writes an ISO date out in words', () => expect(policyDate('2026-12-26')).toBe('26 December 2026'));
  it('keeps anything else as the owner typed it', () => {
    expect(policyDate('2026-02-31')).toBe('2026-02-31');
    expect(policyDate('26 Dec 2026')).toBe('26 Dec 2026');
    expect(policyDate('2026-13-45')).toBe('2026-13-45');
    expect(policyDate('')).toBe('');
  });
});

describe('delivery amounts', () => {
  it('says delivery is free when there is no charge, whatever the limit', () => {
    expect(deliveryLines({ flat: 0, freeAbove: 0 })).toEqual(['Delivery is free on every order.']);
    expect(deliveryLines({ flat: 0, freeAbove: 599 })).toEqual(['Delivery is free on every order.']);
  });
  it('states a charge with no free limit', () => {
    expect(deliveryLines({ flat: 89, freeAbove: 0 })).toEqual(['Delivery and packing is ₹89 for each order.']);
  });
  it('states a charge with a free limit', () => {
    expect(deliveryLines({ flat: 89, freeAbove: 1499 })).toEqual([
      'Delivery and packing is ₹89 for each order. It is free when your pieces come to ₹1,499 or more after any offer.',
    ]);
  });
  it('mentions gift wrap only when it has a price', () => {
    expect(deliveryLines({ flat: 89, freeAbove: 0, wrap: 30 })).toContain('Gift wrap is ₹30 once for each order.');
    expect(deliveryLines({ flat: 89, freeAbove: 0, wrap: 0 }).join(' ')).not.toMatch(/wrap/i);
  });
});

describe('payee', () => {
  it('is embox whenever Terms says embox receives the money (CX-10, D-46)', () => {
    if (LEGAL.confirmPayee) expect(SITE.upi.payeeName).toMatch(/embox/i);
  });
});

describe('legal.mjs as the shop fills it in', () => {
  it('has no value of spaces only or with spaces around it, which would leave an empty label', () => {
    for (const [name, value] of Object.entries(LEGAL)) if (typeof value === 'string') expect(value, name).toBe(value.trim());
  });
  it('names the analytics on the privacy page as soon as analytics is switched on', () => {
    if (SITE.cfAnalyticsToken) expect(LEGAL.analytics, 'fill in "analytics" in src/config/legal.mjs').not.toBe('');
  });
});
