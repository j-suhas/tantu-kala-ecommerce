/**
 * Shop settings: delivery, gift wrap, bulk limits and offers.
 * Every amount is in whole rupees, without quotes.
 *
 * No page reads this file yet. Until task L3-1 switches the cart over, delivery and offers still
 * come from src/config/site.mjs. After that, changing a number here changes the order total. A value
 * that is not allowed makes the order total refuse every order, so nobody pays a wrong amount.
 *
 * The UPI ID is not here on purpose: where the money goes changes only through a reviewed
 * code change (LLD-07 section 4, threat T3).
 */
export const SETTINGS = {
  shipping: {
    // Delivery charge added to an order, packaging included.
    standard: 89,
    // Delivery is free when the goods, after any offer, come to this much or more.
    // 0 means delivery is never free automatically.
    freeAbove: 599,
  },

  giftWrap: {
    // Charged once per order, however many pieces are in it.
    fee: 30,
  },

  giftMessage: {
    // Longest gift message a customer can write, in characters.
    maxLength: 500,
  },

  cart: {
    // From this many pieces, the cart suggests asking for bulk rates. The customer can ignore it.
    bulkPitchQty: 10,
    // Above this many pieces, the order becomes a quote request instead of a payment.
    // Must be more than bulkPitchQty.
    quoteAboveQty: 25,
  },

  offers: {
    // Offers that apply by themselves. Only full-price pieces get the percentage off, and an
    // order never gets two offers. minGoods is the value of all the pieces before the offer.
    // Leave the list empty ([]) for no automatic offer.
    auto: [{ minGoods: 500, percentOff: 20, label: '20% off orders of ₹500 or more' }],

    // Codes the customer types in. Each code gives a percentage off OR free delivery, not both.
    // minGoods, validFrom and validUntil can be left out. Dates are whole days in India, and the
    // validUntil day still counts. Examples:
    //   { code: 'EXAMPLE10', percentOff: 10, validFrom: '2027-01-01', validUntil: '2027-01-31' }
    //   { code: 'EXAMPLESHIP', freeDelivery: true, minGoods: 300 }
    codes: [],
  },
};
