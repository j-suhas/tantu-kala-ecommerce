/**
 * The custom order form at /custom-order/. false: no page and no link to it, "Custom orders" leads to the
 * contact page. Set it to true only when the order script takes requests and photos (L4-1 part B).
 *
 * The brief wants this value in src/config/requests.mjs. That file is the lead's to add (work/L4-1/handoff.md).
 */
export const REQUESTS_OPEN = false;

/** Where "Custom orders" leads. */
export const customOrderHref = REQUESTS_OPEN ? '/custom-order/' : '/contact/#custom';
