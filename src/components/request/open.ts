/**
 * The custom order form at /custom-order/. false: no page and no link to it, "Custom orders" leads to the
 * contact page.
 *
 * Before it is set to true: the order script takes requests (`REQUESTS_OPEN` is `true` in its Script Properties), the
 * address stands in the URL registry, and the browser tests of work/L4-1/ run in CI. For a pause use the switch in the
 * script and leave this one: it works at once and needs no new build, and the page then leads to WhatsApp.
 *
 * The brief wants this value in src/config/requests.mjs. That file is the lead's to add (work/L4-1/handoff.md).
 */
export const REQUESTS_OPEN = false;

/** Where "Custom orders" leads. */
export const customOrderHref = REQUESTS_OPEN ? '/custom-order/' : '/contact/#custom';
