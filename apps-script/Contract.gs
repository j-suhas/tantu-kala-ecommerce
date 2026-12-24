/**
 * The limits and numbers of the contract, for the order script. A copy of tests/contracts/contract.json:
 * tests/gs/contract.test.mjs fails when one value differs. Change the contract first (LLD-05 section 4a,
 * LLD-06 section 2a), then this file. The names hold no function, so load order does not matter.
 */

/** Longest message, in characters: before parsing, and after it by action. */
var MAX_BODY_ = { beforeParsing: 600000, 'request.uploadPhoto': 600000, other: 100000 };

/** The cleaning step for line, text and name values. */
var CLEAN_REMOVE_ = '[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F-\\u009F\\u00AD\\u061C\\u115F\\u1160\\u200B\\u200E\\u200F\\u2028-\\u202E\\u2060-\\u206F\\u2800\\u3164\\uFEFF\\uFFA0\\u{E0000}-\\u{E007F}\\u{E0100}-\\u{E01EF}]';
var CLEAN_VISIBLE_ = '[\\p{L}\\p{N}\\p{P}\\p{S}]';

/** Shape of each kind of value. */
var RULES_ = {
  name: '^\\p{L}[\\p{L}\\p{M}\\u200C\\u200D .\'\\u2019-]*$',
  line: '^[^\\u0000-\\u001F\\u007F-\\u009F]+$',
  text: '^[^\\u0000-\\u0009\\u000B-\\u001F\\u007F-\\u009F]+$',
  phone: '^[6-9][0-9]{9}$',
  pincode: '^[1-9][0-9]{5}$',
  email: '^[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)+$',
  slug: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
  facet: '^[a-z0-9]+(?:[:-][a-z0-9]+)*$',
  offerCode: '^[A-Za-z0-9]+$',
  savedCode: '^[A-Z0-9]+$',
  token: '^[A-Za-z0-9_-]{22}$',
  empty: '^$',
  buildToken: '^[A-Za-z0-9_-]+$',
  buildId: '^[A-Za-z0-9][A-Za-z0-9._-]*$',
  orderRef: '^TK-(?:[0-9]{6}-[A-HJ-NP-Z2-9]{4}|[0-9]{4}-[0-9A-F]{4})$',
  requestId: '^RQ-[0-9]{6}-[A-HJ-NP-Z2-9]{4}$',
  reviewId: '^RV-[0-9]{6}-[A-HJ-NP-Z2-9]{4}$',
  uploadId: '^R[QV]-[0-9]{6}-[A-HJ-NP-Z2-9]{4}$',
  date: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$',
  time: '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\\.[0-9]{3})?Z$',
  utm: '^[A-Za-z0-9][A-Za-z0-9._~-]*$',
  host: '^[a-z0-9][a-z0-9.-]*$',
  path: '^/[A-Za-z0-9/_-]*$',
  base64: '^[A-Za-z0-9+/]+={0,2}$',
  consignment: '^[A-Za-z0-9][A-Za-z0-9-]*$',
  httpsUrl: '^https://[A-Za-z0-9.-]+(?:/[^\\s"\'<>]*)?$',
  orderStatus: '^(?:Placed|Payment claimed|Paid|In making|Shipped|Delivered|Cancelled|Expired)$',
  requestType: '^(?:custom|bulk)$',
  photoType: '^image/(?:jpeg|png)$',
  eventName: '^(?:checkout_start|order_placed|place_failed|bulk_pitch_shown|filter_dead_end|client_error)$',
  actionName: '^(?:order\\.(?:create|claimPaid|status|payInfo)|request\\.(?:create|uploadPhoto)|review\\.create|campaign\\.remaining|event\\.log)$',
  eventCode: '^(?:INVALID_FIELD|PRICE_CHANGED|UNAVAILABLE|QUOTE_REQUIRED|NOT_FOUND|ALREADY_PAID|CLOSED|RATE_LIMITED|SERVER|TIMEOUT|OFFLINE|BAD_REPLY|SCRIPT|HONEYPOT)$',
  browser: '^(?:chrome|safari|firefox|edge|samsung|other)$',
  fieldPath: '^[A-Za-z0-9]+(?:\\[[0-9]{1,2}\\])?(?:\\.[A-Za-z0-9-]+)*$',
  codeStatus: '^(?:applied|unknown|not-started|expired|below-minimum|no-full-price|not-better)$',
  quoteReason: '^(?:large-item|quantity)$',
};

var ENVELOPE_ = {
  key: { actions: 'keyed actions', needed: 'yes', rule: 'token', min: 22, max: 22 },
  buildId: { actions: 'every action', needed: 'yes', rule: 'buildId', min: 1, max: 40 },
  hp: { actions: 'every action', needed: 'yes', rule: 'empty', min: 0, max: 0 },
};

/** Counters. count is what is still allowed; the next one is refused, marked or only counted. */
var LIMITS_ = {
  'order.phone': { count: 3, window: '1 hour', past: 'mark' },
  'order.all': { count: 30, window: '1 hour', past: 'mark' },
  'order.day': { count: 300, window: '1 day', past: 'refuse' },
  'request.phone': { count: 3, window: '1 hour', past: 'mark' },
  'request.all': { count: 20, window: '1 hour', past: 'mark' },
  'request.day': { count: 100, window: '1 day', past: 'refuse' },
  'lookup.ref': { count: 5, window: '10 minutes', past: 'refuse' },
  'lookup.phone': { count: 5, window: '10 minutes', past: 'refuse' },
  'review.day': { count: 50, window: '1 day', past: 'refuse' },
  'token.wrong': { count: 30, window: '10 minutes', past: 'refuse' },
  'photo.day': { count: 200, window: '1 day', past: 'refuse' },
  'campaign.all': { count: 300, window: '10 minutes', past: 'refuse' },
  'event.day': { count: 2000, window: '1 day', past: 'refuse' },
  'log.refused': { count: 200, window: '1 day', past: 'count only' },
  'log.other': { count: 1000, window: '1 day', past: 'count only' },
};

/** Other numbers of the server. */
var NUMBERS_ = {
  expireOrderHours: 72,
  payScreenHours: 72,
  clockSetBackHours: 1,
  lastOrderDays: 7,
  remindOrderHours: 24,
  quoteDays: 10,
  remindQuoteDays: 1,
  lateClaimDays: 7,
  uploadTokenHours: 1,
  priceListMinutes: 5,
  priceListRefetchMinutes: 1,
  mismatchRefetchSeconds: 15,
  keyCacheHours: 6,
  lockWaitSeconds: 10,
  secretMinLength: 32,
  emailReserve: 20,
  logKeepDays: 90,
};

/** Every action, and every field its message may have. Whatever is not listed is ignored. */
var ACTIONS_ = {
  'order.create': {
    key: true,
    fields: {
      items: { rule: 'list', min: 1, max: 50, needed: 'yes' },
      'items[].slug': { rule: 'slug', min: 1, max: 60, needed: 'yes' },
      'items[].qty': { rule: 'whole', min: 1, max: 1000, needed: 'yes' },
      'items[].personalisation': { rule: 'map', min: 0, max: 5, needed: 'no' },
      'items[].personalisation.{name}': { rule: 'slug', min: 1, max: 40, needed: 'no' },
      'items[].personalisation.*': { rule: 'line', min: 1, max: 60, needed: 'no' },
      offerCode: { rule: 'offerCode', min: 4, max: 16, needed: 'no' },
      giftWrap: { rule: 'bool', needed: 'no' },
      giftMessage: { rule: 'text', min: 1, max: 500, needed: 'no' },
      'customer.name': { rule: 'name', min: 2, max: 50, needed: 'yes' },
      'customer.phone': { rule: 'phone', min: 10, max: 10, needed: 'yes' },
      'customer.address': { rule: 'text', min: 10, max: 300, needed: 'yes' },
      'customer.pincode': { rule: 'pincode', min: 6, max: 6, needed: 'yes' },
      'customer.city': { rule: 'line', min: 1, max: 60, needed: 'no' },
      'customer.state': { rule: 'line', min: 1, max: 60, needed: 'no' },
      note: { rule: 'text', min: 1, max: 500, needed: 'no' },
      'clientTotals.itemsSubtotal': { rule: 'whole', min: 0, max: 9999999, needed: 'yes' },
      'clientTotals.discount': { rule: 'whole', min: 0, max: 9999999, needed: 'yes' },
      'clientTotals.delivery': { rule: 'whole', min: 0, max: 9999999, needed: 'yes' },
      'clientTotals.wrapFee': { rule: 'whole', min: 0, max: 9999999, needed: 'yes' },
      'clientTotals.total': { rule: 'whole', min: 0, max: 9999999, needed: 'yes' },
      'source.utmSource': { rule: 'utm', min: 1, max: 60, needed: 'no' },
      'source.utmMedium': { rule: 'utm', min: 1, max: 60, needed: 'no' },
      'source.utmCampaign': { rule: 'utm', min: 1, max: 60, needed: 'no' },
      'source.utmContent': { rule: 'utm', min: 1, max: 60, needed: 'no' },
      'source.referrerHost': { rule: 'host', min: 1, max: 100, needed: 'no' },
      'source.landingPath': { rule: 'path', min: 1, max: 200, needed: 'no' },
    },
  },
  'order.claimPaid': {
    key: false,
    fields: {
      ref: { rule: 'orderRef', min: 12, max: 14, needed: 'yes' },
      claimToken: { rule: 'token', min: 22, max: 22, needed: 'yes' },
    },
  },
  'order.status': {
    key: false,
    fields: {
      ref: { rule: 'orderRef', min: 12, max: 14, needed: 'yes' },
      phone: { rule: 'phone', min: 10, max: 10, needed: 'yes' },
    },
  },
  'order.payInfo': {
    key: false,
    fields: {
      ref: { rule: 'orderRef', min: 12, max: 14, needed: 'yes' },
      payToken: { rule: 'token', min: 22, max: 22, needed: 'yes' },
    },
  },
  'request.create': {
    key: true,
    fields: {
      type: { rule: 'requestType', min: 4, max: 6, needed: 'yes' },
      description: { rule: 'text', min: 1, max: 1000, needed: 'unless bulk with a cart' },
      quantity: { rule: 'whole', min: 1, max: 10000, needed: 'no' },
      budget: { rule: 'line', min: 1, max: 60, needed: 'no' },
      occasion: { rule: 'line', min: 1, max: 60, needed: 'no' },
      neededBy: { rule: 'date', min: 10, max: 10, needed: 'no' },
      'contact.name': { rule: 'name', min: 2, max: 50, needed: 'yes' },
      'contact.phone': { rule: 'phone', min: 10, max: 10, needed: 'yes' },
      'contact.email': { rule: 'email', min: 6, max: 254, needed: 'no' },
      'contact.company': { rule: 'line', min: 1, max: 100, needed: 'no' },
      cart: { rule: 'list', min: 1, max: 50, needed: 'no' },
      'cart[].slug': { rule: 'slug', min: 1, max: 60, needed: 'yes' },
      'cart[].qty': { rule: 'whole', min: 1, max: 1000, needed: 'yes' },
      'cart[].personalisation': { rule: 'map', min: 0, max: 5, needed: 'no' },
      'cart[].personalisation.{name}': { rule: 'slug', min: 1, max: 40, needed: 'no' },
      'cart[].personalisation.*': { rule: 'line', min: 1, max: 60, needed: 'no' },
      'delivery.address': { rule: 'text', min: 10, max: 300, needed: 'yes' },
      'delivery.pincode': { rule: 'pincode', min: 6, max: 6, needed: 'yes' },
      'delivery.city': { rule: 'line', min: 1, max: 60, needed: 'no' },
      'delivery.state': { rule: 'line', min: 1, max: 60, needed: 'no' },
      photoCount: { rule: 'whole', min: 0, max: 5, needed: 'yes' },
    },
  },
  'request.uploadPhoto': {
    key: false,
    fields: {
      requestId: { rule: 'uploadId', min: 14, max: 14, needed: 'yes' },
      uploadToken: { rule: 'token', min: 22, max: 22, needed: 'yes' },
      index: { rule: 'whole', min: 0, max: 4, needed: 'yes' },
      mime: { rule: 'photoType', min: 9, max: 10, needed: 'yes' },
      base64: { rule: 'base64', min: 16, max: 546136, needed: 'yes' },
    },
  },
  'review.create': {
    key: true,
    fields: {
      ref: { rule: 'orderRef', min: 12, max: 14, needed: 'yes' },
      phone: { rule: 'phone', min: 10, max: 10, needed: 'yes' },
      rating: { rule: 'whole', min: 1, max: 5, needed: 'yes' },
      text: { rule: 'text', min: 1, max: 500, needed: 'yes' },
      displayName: { rule: 'line', min: 1, max: 40, needed: 'no' },
      consent: { rule: 'bool', needed: 'yes' },
      photoCount: { rule: 'whole', min: 0, max: 3, needed: 'yes' },
    },
  },
  'campaign.remaining': {
    key: false,
    fields: {
      campaignId: { rule: 'slug', min: 1, max: 60, needed: 'yes' },
    },
  },
  'event.log': {
    key: false,
    fields: {
      events: { rule: 'list', min: 1, max: 20, needed: 'yes' },
      'events[].name': { rule: 'eventName', min: 11, max: 16, needed: 'yes' },
      'events[].at': { rule: 'time', min: 20, max: 24, needed: 'yes' },
      'events[].page': { rule: 'path', min: 1, max: 200, needed: 'no' },
      'events[].action': { rule: 'actionName', min: 9, max: 19, needed: 'no' },
      'events[].code': { rule: 'eventCode', min: 6, max: 14, needed: 'no' },
      'events[].buildId': { rule: 'buildId', min: 1, max: 40, needed: 'no' },
      'events[].browser': { rule: 'browser', min: 4, max: 7, needed: 'no' },
      'events[].filters': { rule: 'list', min: 0, max: 5, needed: 'no' },
      'events[].filters[]': { rule: 'facet', min: 1, max: 60, needed: 'no' },
    },
  },
  'site.export': {
    key: false,
    fields: {
      buildToken: { rule: 'buildToken', min: 22, max: 64, needed: 'yes' },
    },
  },
};

/** The settings part of the site.export reply: the allowed values of the Settings tab. */
var SETTINGS_FIELDS_ = {
  'shipping.standard': { rule: 'whole', min: 0, max: 500, needed: 'yes' },
  'shipping.freeAbove': { rule: 'whole', min: 0, max: 10000, needed: 'yes' },
  'giftWrap.fee': { rule: 'whole', min: 0, max: 500, needed: 'yes' },
  'giftMessage.maxLength': { rule: 'whole', min: 1, max: 500, needed: 'yes' },
  'cart.bulkPitchQty': { rule: 'whole', min: 1, max: 1000, needed: 'yes' },
  'cart.quoteAboveQty': { rule: 'whole', min: 1, max: 1000, needed: 'yes' },
  'offers.auto': { rule: 'list', min: 0, max: 20, needed: 'yes' },
  'offers.auto[].minGoods': { rule: 'whole', min: 0, max: 9999999, needed: 'yes' },
  'offers.auto[].percentOff': { rule: 'whole', min: 1, max: 50, needed: 'yes' },
  'offers.auto[].label': { rule: 'line', min: 1, max: 80, needed: 'yes' },
  'offers.codes': { rule: 'list', min: 0, max: 50, needed: 'yes' },
  'offers.codes[].code': { rule: 'savedCode', min: 4, max: 16, needed: 'yes' },
  'offers.codes[].percentOff': { rule: 'whole', min: 1, max: 99, needed: 'no' },
  'offers.codes[].freeDelivery': { rule: 'bool', needed: 'no' },
  'offers.codes[].minGoods': { rule: 'whole', min: 0, max: 9999999, needed: 'no' },
  'offers.codes[].validFrom': { rule: 'date', min: 10, max: 10, needed: 'no' },
  'offers.codes[].validUntil': { rule: 'date', min: 10, max: 10, needed: 'no' },
};
