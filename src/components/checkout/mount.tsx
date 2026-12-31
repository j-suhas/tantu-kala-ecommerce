/** Starts the checkout on /cart/. */
import './fresh';
import { render } from 'preact';
import CheckoutApp from './CheckoutApp';
import { drawInto } from './parts';
import type { Shop } from './view';

const root = document.getElementById('checkout');
if (root) {
  drawInto(root, () => {
    const shop: Shop = JSON.parse(root.dataset.shop!);
    root.replaceChildren(); // the "getting ready" part of the page
    render(<CheckoutApp shop={shop} />, root);
  });
}
