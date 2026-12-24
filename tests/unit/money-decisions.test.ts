// The one place that pins a decided money value, so that changing it is seen and confirmed and does not slip in
// with another edit. Everything else reads the settings and follows them. Add here only values that are decisions.
import { describe, expect, it } from 'vitest';
import { SETTINGS } from '../../src/config/settings.mjs';

describe('money decisions', () => {
  it('delivery is charged at ₹89 (decision D-06)', () => {
    expect(
      SETTINGS.shipping.standard,
      `You changed the delivery charge in src/config/settings.mjs from ₹89 to ₹${SETTINGS.shipping.standard}. ` +
        'Customers pay this amount, so this check stops the change until a developer has confirmed it. ' +
        'If it is what you meant, ask a developer to update tests/unit/money-decisions.test.ts.',
    ).toBe(89);
  });
});
