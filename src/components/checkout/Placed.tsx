/**
 * An order the server has. L3-3 replaces this with the payment screens. It has no way to pay on purpose, so the
 * switch in site.mjs must not say 'site' before that.
 */
import type { CheckoutState } from '../../lib/checkout-machine';
import type { LastOrder } from '../../lib/checkout-store';
import { inr } from '../../lib/format';
import { whatsappLink } from '../../lib/whatsapp';
import { WhatsApp } from './parts';

interface Props {
  screen: CheckoutState;
  order: LastOrder;
  /** What was ordered; empty after a reload. */
  items: { name: string; qty: number }[];
  inBag: number;
  onLeave: () => void;
}

const paid = (ref: string) =>
  `If you have paid, please don't pay again. Message us on WhatsApp with order ${ref} and a screenshot of the payment, and we'll check it and sort it out with you.`;

function text(screen: CheckoutState, ref: string): { title: string; body: string } {
  switch (screen) {
    case 'placed':
      return { title: 'Your order is placed', body: 'We will show you how to pay here.' };
    case 'paymentClaimed':
      return { title: 'Your order is in', body: 'Message us on WhatsApp if you have a question about it.' };
    case 'expired':
      return { title: 'This order had closed', body: `This order had closed, because we had no payment for it after 3 days. ${paid(ref)}` };
    case 'cancelled':
      return { title: 'This order was cancelled', body: `This order was cancelled. ${paid(ref)}` };
    default:
      return {
        title: "Please don't pay for this order now",
        body: `This order is more than 3 days old, so please don't pay here now. Message us on WhatsApp with order ${ref}. We'll tell you if it is still open. If you have already paid, tell us that too.`,
      };
  }
}

export default function Placed({ screen, order, items, inBag, onLeave }: Props) {
  const { title, body } = text(screen, order.ref);
  const ask = screen === 'closed' ? `Hello, is order ${order.ref} still open?` : `Hello, I have a question about order ${order.ref}.`;
  const placed = screen === 'placed';
  return (
    <div class="co-narrow" data-testid="order-screen" data-screen={screen}>
      <h1 id="co-title" tabIndex={-1}>{title}</h1>
      <dl class="co-facts">
        <div><dt>Order number</dt><dd class="co-ref" data-testid="order-ref">{order.ref}</dd></div>
        {items.length > 0 && placed && (
          <div>
            <dt>Pieces</dt>
            <dd data-testid="order-items">{items.map((i, n) => <span class="co-row" key={n}>{i.qty} × {i.name}</span>)}</dd>
          </div>
        )}
        {screen !== 'closed' && <div><dt>Total</dt><dd data-testid="order-total">{inr(order.total)}</dd></div>}
        {screen !== 'closed' && <div><dt>Status</dt><dd data-testid="order-status">{placed ? 'Placed, not paid yet' : order.status}</dd></div>}
      </dl>
      <p>{body}</p>
      {placed && <p class="co-small">You pay in full in advance. No refund once we start making your order.</p>}
      <WhatsApp href={whatsappLink(ask)} second testid="order-whatsapp">Ask about this order on WhatsApp</WhatsApp>
      {inBag > 0 && <p data-testid="still-in-bag">Your bag still holds {inBag} {inBag === 1 ? 'piece' : 'pieces'}. {inBag === 1 ? 'It is' : 'They are'} not part of this order.</p>}
      <button class="co-link" type="button" data-testid="leave-order" onClick={onLeave}>{inBag > 0 ? 'Back to your bag' : 'Start a new order'}</button>
    </div>
  );
}
