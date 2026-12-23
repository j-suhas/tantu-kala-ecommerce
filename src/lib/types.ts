/**
 * Shared types for Tantu Kala v2 (F-1). PLAIN TYPES ONLY: no runtime code and no
 * imports, so the site and `apps-script/` tooling can both reuse this file.
 * Sources: ARCHITECTURE §3, LLD-05 §2-§4 and §4a (field limits), LLD-06 §3-§5, LLD-07 §3-§4.
 * Example messages for every action: tests/contracts/. Change an example first, then this file.
 */

/* ------------------------------ Products ------------------------------ */

/** v2 status values (ARCHITECTURE §3.1). */
export type ProductStatus = 'available' | 'made-to-order' | 'sold-out' | 'hidden';

/**
 * Spellings still used by the current `products.json` (`sold_out`). Accepted on
 * input so the data file needs no edit; F-2 decides when to migrate them.
 */
export type LegacyProductStatus = 'made_to_order' | 'sold_out';

export type TypeTag = `type:${string}`;
export type OccasionTag = `occasion:${string}`;
/** Prefixed tags plus free tags (existing data uses free tags only). */
export type Tag = TypeTag | OccasionTag | (string & {});

export interface PersonalisationField {
  id: string;
  label: string;
  type: 'text' | 'choice';
  options?: string[];
  maxLength?: number;
}

export type ShippingClass = 'standard' | 'large';

export interface Product {
  slug: string;
  name: string;
  /** Rupees. `null` appears in current data; F-2 decides if that stays valid. */
  price: number | null;
  /** File name under `public/images/products/`. */
  image: string;
  shortDescription: string;
  description: string;
  status: ProductStatus | LegacyProductStatus;
  tags: Tag[];
  images?: string[];
  /** Slugs of included products (combos, CAT-4). */
  includes?: string[];
  /** Units per item, default 1; for combos the sum of included pieces. */
  pieces?: number;
  personalisation?: PersonalisationField[];
  /** Percent off `price`; `null` appears in current data. */
  discountPercent?: number | null;
  /** Informational only; `null` appears in current data. */
  stock?: number | null;
  leadTimeDays?: number;
  shippingClass?: ShippingClass;
}

/* --------------------------- Config shapes ---------------------------- */

/**
 * No revenue target and no capacity here: this file and the config are public (THREATS R-21). Targets
 * live in the Sheet only; capacity belongs to L2-2, on the server.
 */
export interface Campaign {
  id: string;
  name: string;
  occasionTag: OccasionTag;
  startISO: string;
  endISO: string;
  cutoffISO: string;
  bannerText: string;
}

export interface CollectionQuery {
  types?: string[];
  occasions?: string[];
  tags?: string[];
}

export interface Collection {
  slug: string;
  title: string;
  blurb: string;
  query: CollectionQuery;
}

/* ------------------------- Shop settings (LLD-07) --------------------- */

/** An offer that applies by itself. `percentOff` is a whole number from 1 to 50 (LLD-07 §4). */
export interface AutoOffer {
  minGoods: number;
  percentOff: number;
  label: string;
}

/** `code` is in capitals. Exactly one benefit: `percentOff` (1 to 99) or `freeDelivery: true`. */
export interface OfferCode {
  code: string;
  percentOff?: number;
  freeDelivery?: boolean;
  minGoods?: number;
  /** First day in India, YYYY-MM-DD. */
  validFrom?: string;
  /** Last day in India, YYYY-MM-DD; that day still counts. */
  validUntil?: string;
}

/** Shape of `src/config/settings.mjs`. Everything here is public, offer codes too (R-03). */
export interface SiteSettings {
  shipping: { standard: number; freeAbove: number };
  giftWrap: { fee: number };
  giftMessage: { maxLength: number };
  cart: { bulkPitchQty: number; quoteAboveQty: number };
  offers: { auto: AutoOffer[]; codes: OfferCode[] };
}

/* ----------------------- /pricing.json (LLD-05 §9a) ------------------- */

/** One product in the feed. Hidden products are left out. */
export interface PricingFeedProduct {
  slug: string;
  name: string;
  price: number | null;
  discountPercent: number;
  status: LegacyProductStatus | ProductStatus;
  /** New. Without it a large piece is priced as a normal order. */
  shippingClass: ShippingClass;
  /** New. Slugs inside a combo; `[]` for a single piece. The server checks each one can be sold. */
  includes: string[];
  /** New. The server checks an order line against these. */
  personalisation: PersonalisationField[];
  /** New. Pieces in one unit, for the OrderItems tab. */
  pieces: number;
  /** New. Only the `type:` and `occasion:` tags, for the OrderItems tab. */
  tags: string[];
}

export interface PricingFeed {
  products: PricingFeedProduct[];
  /** Old rules, read by the v1 script only. Keep until that script is retired (R-59). */
  coupons: { autoOrderValue: { minSubtotal: number; percentOff: number; label: string }[] };
  /** Old rules, read by the v1 script only. Keep until that script is retired (R-59). */
  shipping: { flat: number; freeAbove: number; strikethroughFrom?: number };
  /** New. The only rules the v2 script reads. */
  settings: SiteSettings;
  /** New. Same value as on every page and in `/build.json`. */
  buildId: string;
}

/* ------------------------------- Cart -------------------------------- */

export interface CartLine {
  slug: string;
  qty: number;
  /** Values keyed by `PersonalisationField.id`. */
  personalisation?: Record<string, string>;
}

/* ---------------------- Apps Script API (LLD-05) ---------------------- */

/** Every code a reply can carry. What each action can return is in `ApiActions[…]['errors']`. */
export type ErrorCode =
  | 'INVALID_FIELD'
  | 'PRICE_CHANGED'
  | 'UNAVAILABLE'
  | 'QUOTE_REQUIRED'
  | 'NOT_FOUND'
  | 'ALREADY_PAID'
  | 'CLOSED'
  | 'RATE_LIMITED'
  | 'SERVER';

/** Codes in the Log tab. `SPAM` (hidden field filled) is logged but never sent to the caller. */
export type LogCode = ErrorCode | 'OK' | 'SPAM';

export type OrderStatus =
  | 'Placed'
  | 'Payment claimed'
  | 'Paid'
  | 'In making'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Expired';

/** Where a parcel goes. */
export interface DeliveryAddress {
  address: string;
  pincode: string;
  city?: string;
  state?: string;
}

/** `phone` is ten digits, nothing else: the client removes +91, a leading 0 and spaces. */
export interface CustomerInfo extends DeliveryAddress {
  name: string;
  phone: string;
}

/** Whole rupees. */
export interface OrderTotals {
  itemsSubtotal: number;
  discount: number;
  delivery: number;
  wrapFee: number;
  total: number;
}

/** How the visitor arrived. Not personal; a value that breaks the rules is dropped, not refused. */
export interface OrderSource {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  /** Host only, such as `www.instagram.com`. */
  referrerHost?: string;
  /** Path only: never a query string or a `#` part. */
  landingPath?: string;
}

/** What became of an offer code; same values as the pricing engine (`src/lib/pricing.ts`). */
export type CodeStatus =
  | 'applied'
  | 'unknown'
  | 'not-started'
  | 'expired'
  | 'below-minimum'
  | 'no-full-price'
  | 'not-better';

/** Everything the summary needs to show the right total without a page reload. */
export interface PriceChangedDetail {
  totals: OrderTotals;
  /** Every line, in cart order. `index` is its place in `items`: two lines can share a slug. */
  lines: { index: number; slug: string; unitPrice: number; lineTotal: number }[];
  /** Label of the offer in `totals.discount` or free delivery; `null` when there is none. */
  offerLabel: string | null;
  /** `null` when the order carried no code. */
  codeStatus: CodeStatus | null;
}

/** Extra parts of an error, by code. A code that is not listed has none. */
export interface ApiErrorExtras {
  /** Path in the payload, such as `customer.pincode` or `items[0].qty`; `key` for a reused key. */
  INVALID_FIELD: { field: string };
  PRICE_CHANGED: { detail: PriceChangedDetail };
  /** The order lines to remove. For a combo it is the combo, never the piece inside it. */
  UNAVAILABLE: { detail: { slugs: string[] } };
  QUOTE_REQUIRED: { detail: { reason: 'large-item' | 'quantity' } };
}

/** No usable reply. The client makes these codes itself; the server never sends them (LLD-05 §5). */
export type ClientErrorCode = 'OFFLINE' | 'TIMEOUT' | 'BAD_REPLY' | 'HONEYPOT';

export type ApiEventName =
  | 'checkout_start'
  | 'order_placed'
  | 'place_failed'
  | 'bulk_pitch_shown'
  | 'filter_dead_end'
  | 'client_error';

/** Only these fields, no free text (R-27). The server drops anything else. */
export interface ApiEvent {
  name: ApiEventName;
  at: string;
  /** Path only: never a query string or a `#` part. */
  page?: string;
  /** Never the build's own action: no page sends it. */
  action?: Exclude<ApiAction, 'site.export'>;
  code?: ErrorCode | ClientErrorCode | 'SCRIPT';
  /** Build the event happened on, when it was queued by an older page. */
  buildId?: string;
  browser?: 'chrome' | 'safari' | 'firefox' | 'edge' | 'samsung' | 'other';
  /** Filter tags of a search with no result. */
  filters?: string[];
}

/** An approved review, as published. Never the order reference, phone or order contents. */
export interface PublicReview {
  productSlug: string;
  rating: number;
  text: string;
  /** Left out when the customer gave none; the page then shows "Tantu Kala customer". */
  displayName?: string;
  /** Day the review was written, YYYY-MM-DD in India. */
  date: string;
}

/**
 * Action name to { payload, data, errors } map. Every reply is HTTP 200; success is in the body.
 * Tokens and keys are 22 characters of base64url (128 bits), see LLD-05 §4a.
 */
export interface ApiActions {
  'order.create': {
    payload: {
      items: CartLine[];
      offerCode?: string;
      giftWrap?: boolean;
      giftMessage?: string;
      customer: CustomerInfo;
      note?: string;
      clientTotals: OrderTotals;
      source?: OrderSource;
    };
    /** `status` is the current one, so a late retry never shows the pay screen for a paid order. */
    data: { ref: string; total: number; status: OrderStatus; claimToken: string };
    errors:
      | 'INVALID_FIELD'
      | 'PRICE_CHANGED'
      | 'UNAVAILABLE'
      | 'QUOTE_REQUIRED'
      | 'RATE_LIMITED'
      | 'SERVER';
  };
  /** `Expired` and `Cancelled` stay as they are: the page then leads to WhatsApp (LLD-04 section 4a). */
  'order.claimPaid': {
    payload: { ref: string; claimToken: string };
    data: { status: OrderStatus };
    errors: 'NOT_FOUND' | 'RATE_LIMITED' | 'SERVER';
  };
  'order.status': {
    payload: { ref: string; phone: string };
    data: {
      status: OrderStatus;
      updatedAt: string;
      courier?: string;
      trackingNumber?: string;
      trackingUrl?: string;
    };
    errors: 'NOT_FOUND' | 'RATE_LIMITED' | 'SERVER';
  };
  'order.payInfo': {
    payload: { ref: string; payToken: string };
    /** No payee and no UPI ID: the page takes them from `SITE.upi` only (R-05). */
    data: { amount: number };
    errors: 'NOT_FOUND' | 'ALREADY_PAID' | 'CLOSED' | 'RATE_LIMITED' | 'SERVER';
  };
  'request.create': {
    payload: {
      type: 'custom' | 'bulk';
      /** Needed unless it is a bulk request with a cart. */
      description?: string;
      /** Pieces in all. */
      quantity?: number;
      budget?: string;
      occasion?: string;
      /** YYYY-MM-DD */
      neededBy?: string;
      contact: { name: string; phone: string; email?: string; company?: string };
      /** Bulk requests may prefill from the cart. */
      cart?: CartLine[];
      /** Sent when a cart over the limit becomes a quote, so the price can include delivery. */
      delivery?: DeliveryAddress;
      photoCount: number;
    };
    data: { requestId: string; uploadTokens: string[] };
    errors: 'INVALID_FIELD' | 'RATE_LIMITED' | 'SERVER';
  };
  /** Photos of a request and of a review. */
  'request.uploadPhoto': {
    payload: {
      /** `requestId` or `reviewId` from the reply that gave the token. */
      requestId: string;
      uploadToken: string;
      /** 0 for the first photo; the token at the same place in `uploadTokens` belongs to it. */
      index: number;
      mime: 'image/jpeg' | 'image/png';
      base64: string;
    };
    data: { ok: true };
    errors: 'INVALID_FIELD' | 'NOT_FOUND' | 'RATE_LIMITED' | 'SERVER';
  };
  'review.create': {
    payload: {
      ref: string;
      phone: string;
      rating: number;
      text: string;
      displayName?: string;
      /** May the shop show the review? Stored either way; `false` is never published. */
      consent: boolean;
      photoCount: number;
    };
    data: { reviewId: string; uploadTokens: string[] };
    /** Every refusal is NOT_FOUND, also for a bad field, so nothing about the order leaks (R-30). */
    errors: 'NOT_FOUND' | 'RATE_LIMITED' | 'SERVER';
  };
  'campaign.remaining': {
    payload: { campaignId: string };
    /** A number only from 0 to 10; above that `'plenty'` (R-21). */
    data: { unitsRemaining: number | 'plenty' };
    errors: 'NOT_FOUND' | 'RATE_LIMITED' | 'SERVER';
  };
  'event.log': {
    /** Up to 20 events or client errors, no personal data. */
    payload: { events: ApiEvent[] };
    data: { ok: true };
    errors: 'RATE_LIMITED' | 'SERVER';
  };
  /** Called by the build only, never by a page (LLD-07 §3). */
  'site.export': {
    payload: { buildToken: string };
    data: { settingsVersion: string; settings: SiteSettings; reviews: PublicReview[] };
    errors: 'NOT_FOUND' | 'RATE_LIMITED' | 'SERVER';
  };
}

export type ApiAction = keyof ApiActions;

/** Actions that save something new and so need an idempotency key. */
export type KeyedAction = 'order.create' | 'request.create' | 'review.create';

/** Pairs each action with its own payload, also when no type argument is given. */
export type ApiRequest<A extends ApiAction = ApiAction> = A extends ApiAction
  ? {
      v: 1;
      action: A;
      buildId: string;
      /** Honeypot; must be empty. */
      hp: string;
      payload: ApiActions[A]['payload'];
    } & (A extends KeyedAction
      ? {
          /** Idempotency key: the same for every retry, until a reply is ok and passes its check. */
          key: string;
        }
      : { key?: undefined })
  : never;

/** `message` is fixed text per code, never the caller's own words and never HTML (R-27). */
export type ApiError<C extends ErrorCode = ErrorCode> = C extends ErrorCode
  ? {
      code: C;
      message: string;
      /** True when sending the same message again can work. */
      retryable: boolean;
    } & (C extends keyof ApiErrorExtras ? ApiErrorExtras[C] : unknown)
  : never;

export interface ApiSuccess<D> {
  ok: true;
  data: D;
  serverTime: string;
}

export interface ApiFailure<C extends ErrorCode = ErrorCode> {
  ok: false;
  error: ApiError<C>;
}

export type ApiResponse<A extends ApiAction = ApiAction> =
  | ApiSuccess<ApiActions[A]['data']>
  | ApiFailure<ApiActions[A]['errors']>;

/** What a function of `src/lib/api.ts` gives back. `retryable` is false only for `HONEYPOT`. */
export type ApiResult<A extends ApiAction = ApiAction> =
  | ApiResponse<A>
  | { ok: false; error: { code: ClientErrorCode; retryable: boolean } };
