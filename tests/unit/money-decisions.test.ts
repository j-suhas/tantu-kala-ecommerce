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
        'Customers pay this amount, so this check stops the change until a developer has confirmed it. ' +
        'If it is what you meant, ask a developer to update tests/unit/money-decisions.test.ts.',
    ).toBe(89);
  });

  // No cart uses these any more. /pricing.json sends them to the order script of version 1, which checks orders from
  // pages that were left open (R-59).
  it("the price list for version 1: free delivery, and 20% off from ₹500", () => {
    const offers = SITE.coupons.autoOrderValue.map(({ minSubtotal, percentOff }) => ({ minSubtotal, percentOff }));
    expect(
      { delivery: SITE.shipping.flat, offers },
      'You changed the delivery charge or the offer in src/config/site.mjs. They no longer change what customers pay: ' +
        'change src/config/settings.mjs, and put the old numbers back here.',
    ).toEqual({ delivery: 0, offers: [{ minSubtotal: 500, percentOff: 20 }] });
  });
});
