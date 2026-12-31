/**
 * The page behind a payment link, at /pay/. false: no page, no script and no style of it in the build.
 * Set it to true only when the order script answers `order.payInfo` (apps-script/PayLink.gs) at the address this
 * build is for. The owner gives out no payment link before that.
 */
export const PAYLINK_OPEN = false;
