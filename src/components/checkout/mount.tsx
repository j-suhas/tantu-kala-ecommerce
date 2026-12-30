/** Starts the checkout on /cart/. */
import { render } from 'preact';
import CheckoutApp from './CheckoutApp';
import type { Shop } from './view';

const root = document.getElementById('checkout');
if (root) {
  const shop: Shop = JSON.parse(root.dataset.shop!);
  root.nextElementSibling!.remove(); // NotLoaded.astro
  root.classList.remove('co-waits');
  root.replaceChildren(); // the "getting ready" part of the page
  render(<CheckoutApp shop={shop} />, root);
}
