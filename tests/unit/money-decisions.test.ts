// The one place that pins a decided money value, so that changing it is seen and confirmed and does not slip in
// with another edit. Everything else reads the settings and follows them. Add here only values that are decisions.
import { describe, expect, it } from 'vitest';
import { SETTINGS } from '../../src/config/settings.mjs';
import { SITE } from '../../src/config/site.mjs';

describe('money decisions', () => {
  it('delivery is charged at ₹89 (decision D-06)', () => {
    expect(
      SETTINGS.shipping.standard,
      `You changed the delivery charge in src/config/settings.mjs from ₹89 to ₹${SETTINGS.shipping.standard}. ` +
        'Customers pay this amount once the new cart is on, so this check stops the change until a developer has confirmed it. ' +
        'If it is what you meant, ask a developer to update tests/unit/money-decisions.test.ts.',
    ).toBe(89);
  });

  // What the live cart charges until the new one is on; these numbers go with the old cart (L3-3).
  it("today's cart: free delivery, and 20% off from ₹500", () => {
    const offers = SITE.coupons.autoOrderValue.map(({ minSubtotal, percentOff }) => ({ minSubtotal, percentOff }));
    expect(
      { delivery: SITE.shipping.flat, offers },
      'You changed the delivery charge or the offer in src/config/site.mjs. Customers pay by these numbers today, so this ' +
        'check stops the change until a developer has confirmed it and updated tests/unit/money-decisions.test.ts.',
    ).toEqual({ delivery: 0, offers: [{ minSubtotal: 500, percentOff: 20 }] });
  });
});
