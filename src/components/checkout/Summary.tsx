/** Every number of the order, one under the other. */
import { inr } from '../../lib/format';
import type { Totals } from '../../lib/pricing';

export default function Summary({ totals }: { totals: Totals }) {
  const { itemsSubtotal, offer, discount, delivery, wrapFee, total } = totals;
  return (
    <dl data-testid="summary">
      <div><dt>Pieces</dt><dd data-testid="sum-pieces">{inr(itemsSubtotal)}</dd></div>
      {offer && discount > 0 && (
        <div><dt>Offer: {offer.label}</dt><dd data-testid="sum-offer">−{inr(discount)}</dd></div>
      )}
      <div><dt>Delivery and packing</dt><dd data-testid="sum-delivery">{delivery ? inr(delivery) : 'Free'}</dd></div>
      {wrapFee > 0 && <div><dt>Gift wrap</dt><dd data-testid="sum-wrap">{inr(wrapFee)}</dd></div>}
      <div class="co-total"><dt>Total to pay</dt><dd data-testid="sum-total">{total === null ? '' : inr(total)}</dd></div>
    </dl>
  );
}
