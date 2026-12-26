/**
 * The custom order form at /custom-order/ and the bulk form at /bulk-order/. false: no page and no link to them,
 * "Custom orders" leads to the contact page.
 *
 * Before it is set to true: the order script takes requests (`REQUESTS_OPEN` is `true` in its Script Properties), both
 * addresses stand in the URL registry, and the browser tests of work/L4-1/ and work/L4-2/ run in CI. For a pause use
 * the switch in the script and leave this one: it works at once and needs no new build, and the pages then lead to
 * WhatsApp.
 *
 * The brief wants this value in src/config/requests.mjs. That file is the lead's to add (work/L4-1/handoff.md).
 */
export const REQUESTS_OPEN = false;

/** Where "Custom orders" leads. */
export const customOrderHref = REQUESTS_OPEN ? '/custom-order/' : '/contact/#custom';

/** Where the bulk card and the over-limit notice of the bag lead, or null: then they stay with WhatsApp. */
export const bulkOrderHref = REQUESTS_OPEN ? '/bulk-order/' : null;
