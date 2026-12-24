/** The number on the cart link, from the new bag. Loaded only when `SITE.ordering` is not 'old'. */
import { BAG_EVENT, countPieces } from '../lib/bag';

const badge = document.getElementById('cart-count');
const link = document.getElementById('cart-link');

function show() {
  if (!badge) return; // the slim header has no number
  const n = countPieces();
  badge.textContent = String(n);
  badge.hidden = n === 0;
  // A label replaces the link's text for screen readers, so it has to carry the count.
  link?.setAttribute('aria-label', n ? `Cart, ${n} item${n === 1 ? '' : 's'}` : 'Cart');
}
show();
window.addEventListener(BAG_EVENT, show);
window.addEventListener('pageshow', show);
