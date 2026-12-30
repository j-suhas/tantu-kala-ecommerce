/** The number on the cart link, and a dot while an order on this device is not paid yet. */
import { BAG_EVENT, countPieces, slot } from '../lib/bag';

const badge = document.getElementById('cart-count');
const dot = document.getElementById('cart-unpaid');
const link = document.getElementById('cart-link');
let unpaid = false;

function show() {
  if (!badge) return; // the slim header has no number
  const n = countPieces();
  badge.textContent = String(n);
  badge.hidden = n === 0;
  if (dot) dot.hidden = !unpaid;
  // "To finish": she may have paid and not come back, so it must not ask for a payment.
  // A label replaces the link's text for screen readers, so it has to carry the count and the dot.
  link?.setAttribute('aria-label', ['Cart', n && `${n} item${n === 1 ? '' : 's'}`, unpaid && 'one order to finish'].filter(Boolean).join(', '));
}

/** The code that checks the record is large, so it comes only on a device that has a recent order. */
async function look() {
  const kept = slot('localStorage', 'tk_last_order_v2').get();
  unpaid = false;
  // Older than 72 hours it cannot be paid here. Reading it then could also remove it, and that is for the cart to do.
  if (badge && kept && Date.now() - kept.firstSent < 72 * 3_600_000) {
    try {
      const [{ keptOrder }, { orderEvent }] = await Promise.all([import('../components/checkout/record'), import('../lib/checkout-store')]);
      const order = keptOrder();
      unpaid = !!order && order.claimed === undefined && orderEvent(order, Date.now()) === 'placed';
    } catch {
      // The file did not come: no dot, and the cart still shows the order.
    }
  }
  show();
}
show();
void look();
window.addEventListener(BAG_EVENT, show);
window.addEventListener('pageshow', (e) => {
  show();
  if (e.persisted) void look();
});
window.addEventListener('storage', (e) => {
  if (e.key === 'tk_last_order_v2' || e.key === null) void look();
});
