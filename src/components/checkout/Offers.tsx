/** The offer in use, the code field, free delivery and the bulk suggestion. */
import { inr } from '../../lib/format';
import type { Totals } from '../../lib/pricing';
import { bulkOrderHref } from '../request/open';
import { Err, Good, Notice, WhatsApp } from './parts';
import { codeMessage, progress, type Shop } from './view';

interface Props {
  shop: Shop;
  totals: Totals;
  more: number | null;
  typed: string;
  error?: string;
  onType: (v: string) => void;
  onApply: () => void;
  bulkHref: string;
  /** An order is on its way: no link leads away from the page. */
  placing: boolean;
}

export default function Offers({ shop, totals, more, typed, error, onType, onApply, bulkHref, placing }: Props) {
  const { offer, freeDelivery } = totals;
  const { freeAbove } = shop.settings.shipping;
  const said = error ? { ok: false, text: error } : codeMessage(totals, shop.settings);
  const pct = freeDelivery.reached ? 100 : progress(totals.goods, freeAbove);
  return (
    <>
      <div class="co-part">
        {offer?.source === 'auto' && <Good>{offer.label}. You save {inr(totals.discount)}.</Good>}
        <div class="co-field">
          <label for="co-code">Offer code <span class="co-opt">(optional)</span></label>
          <div class="co-code">
            <input
              class="co-input"
              id="co-code"
              type="text"
              autocomplete="off"
              autocapitalize="characters"
              enterkeyhint="done"
              data-testid="code"
              value={typed}
              aria-invalid={said && !said.ok ? 'true' : undefined}
              aria-describedby="co-code-said"
              onInput={(e) => onType(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault(); // Enter here never places the order
                e.stopPropagation();
                onApply();
              }}
            />
            <button class="co-btn co-btn-second" type="button" data-testid="code-apply" onClick={onApply}>Apply</button>
          </div>
          <div id="co-code-said" role="status" data-testid="code-said">
            {said && (said.ok ? <p class="co-good"><span aria-hidden="true">✓</span><span>{said.text}</span></p> : <Err>{said.text}</Err>)}
          </div>
        </div>
      </div>
      {(freeDelivery.reached || more !== null) && (
        <div class="co-part" data-testid="free-delivery">
          <p><strong>{freeDelivery.reached ? "You've got free delivery" : `Add ${inr(more!)} more for free delivery`}</strong></p>
          <div class="co-bar" role="progressbar" aria-label="Progress to free delivery" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}
      {totals.bulkPitch && !totals.quoteOnly && (
        <div class="co-part" data-testid="bulk">
          <Notice title="Ordering for a group?">Ask us for bulk rates. Your cart goes with the {bulkOrderHref ? 'request' : 'message'}.</Notice>
          {bulkOrderHref ? <a class="co-btn co-btn-second" href={placing ? undefined : bulkOrderHref} role="link" aria-disabled={placing} data-testid="bulk-form-link">Ask for bulk rates</a>
          : <WhatsApp href={bulkHref} second testid="bulk-link">Ask for bulk rates on WhatsApp</WhatsApp>}
        </div>
      )}
    </>
  );
}
