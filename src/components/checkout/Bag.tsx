/** The pieces: photo, name, choices, price, quantity, remove. */
import { useState } from 'preact/hooks';
import { MAX_QTY, lineKey, setLineQty } from '../../lib/bag';
import { MAX_LINES } from '../../lib/checkout-order';
import { inr } from '../../lib/format';
import type { TotalsLine } from '../../lib/pricing';
import type { CartLine } from '../../lib/types';
import { product as productPath } from '../../lib/urls';
import { whatsappLink } from '../../lib/whatsapp';
import { bulkOrderHref } from '../request/open';
import { Err, Notice } from './parts';
import { bagLabel, mayMiss, type Issue, type Shop } from './view';

interface Props {
  shop: Shop;
  lines: CartLine[];
  issues: (Issue | null)[];
  /** The price of each line, in the same order; missing for a piece that is not in the total. */
  prices: (TotalsLine | undefined)[];
  /** Messages of the server, for a piece by its `lineKey`. */
  errors: Record<string, string>;
  /** The piece, by its `lineKey`, of which she wanted more than the cart takes. */
  over: string | null;
  onOver: (key: string | null) => void;
  onRemove: (line: CartLine) => void;
}

/** The festival warning (mockup, state 12). It never blocks and never changes a total. */
function BagNotice({ shop }: { shop: Shop }) {
  const festival = mayMiss(shop, Date.now());
  if (!festival) return null;
  const text = `Hello, I would like to ask if an order can reach me before ${festival.name}.`;
  return (
    <div class="co-bag-notice" data-testid="bag-notice">
      <Notice title={`This may not arrive before ${festival.name}`}>You can still order. If the date matters, ask us on WhatsApp first.</Notice>
      <a class="co-link" href={whatsappLink(text)} target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>
    </div>
  );
}

/** Where a message about the piece in this place leads. */
export const lineId = (place: number): string => `co-line-${place}`;

/** `wrong`: the id of the message about this quantity. */
function Quantity({ line, name, max, wrong, onOver }: { line: CartLine; name: string; max?: number; wrong?: string; onOver: Props['onOver'] }) {
  const [typed, setTyped] = useState<string | null>(null);
  const key = lineKey(line);
  const put = (qty: number | string) => {
    onOver(Number(qty) > MAX_QTY ? key : null);
    setLineQty(key, qty);
  };
  const keep = () => {
    if (typed !== null) put(typed);
    setTyped(null); // an empty box shows the old number again
  };
  return (
    <div class="co-stepper" role="group" aria-label={`Quantity of ${name}`}>
      <button class="co-step" type="button" aria-label="One less" disabled={line.qty <= 1} onClick={() => put(line.qty - 1)}>−</button>
      <input
        class="co-qty"
        type="text"
        inputMode="numeric"
        autocomplete="off"
        aria-label="Quantity"
        aria-invalid={wrong ? 'true' : undefined}
        aria-describedby={wrong}
        data-testid="line-qty"
        value={typed ?? String(line.qty)}
        onInput={(e) => setTyped(e.currentTarget.value)}
        onBlur={keep}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          e.stopPropagation();
          keep();
        }}
      />
      <button class="co-step" type="button" aria-label="One more" disabled={max !== undefined && line.qty >= max} onClick={() => put(line.qty + 1)}>+</button>
    </div>
  );
}

const TOO_MANY = `At most ${MAX_QTY} of one piece here. For more, ${bulkOrderHref ? 'send us a bulk request or ' : ''}ask on WhatsApp.`;

export default function Bag({ shop, lines, issues, prices, errors, over, onOver, onRemove }: Props) {
  const more = lines.length - MAX_LINES;
  return (
    <div>
      <BagNotice shop={shop} />
      <ul class="co-lines" data-testid="bag-lines">
        {lines.slice(0, MAX_LINES).map((line, i) => {
          const product = shop.products.find((p) => p.slug === line.slug);
          const name = bagLabel(line.slug, shop.products);
          const issue = issues[i];
          const many = over === lineKey(line) && line.qty === MAX_QTY;
          const said = errors[lineKey(line)] ?? (many ? TOO_MANY : undefined);
          const chosen = (product?.personalisation ?? []).filter(({ id }) => line.personalisation?.[id]);
          return (
            <li class={issue?.gone ? 'co-line co-gone' : 'co-line'} key={lineKey(line)} id={lineId(i)} tabIndex={-1} data-testid="bag-line" data-slug={line.slug}>
              {product ? <img class="co-photo" src={product.image} alt={name} width="72" height="72" loading={i > 2 ? 'lazy' : undefined} decoding="async" /> : <span class="co-photo" />}
              <div>
                <div class="co-line-top">
                  <span class="co-name">{name}</span>
                  <span class="co-price" data-testid="line-price">{issue?.gone ? (product ? 'Sold out' : 'Not available') : prices[i] ? inr(prices[i]!.lineTotal) : ''}</span>
                </div>
                {chosen.map(({ id, label }) => <p class="co-small" key={id}>{label}: {line.personalisation![id]}</p>)}
                {(issue || said) && <Err id={`${lineId(i)}-said`}>{issue?.text ?? said}</Err>}
                {issue?.choices && product && (
                  <a class="co-link" href={productPath(product.slug)}>Choose again on its page</a>
                )}
                <div class="co-controls">
                  {!issue?.gone && <Quantity line={line} name={name} max={product?.stock} wrong={(issue ? !issue.choices : many) ? `${lineId(i)}-said` : undefined} onOver={onOver} />}
                  <button
                    class={issue?.gone ? 'co-btn co-btn-second co-btn-small' : 'co-link'}
                    type="button"
                    aria-label={`Remove ${name}`}
                    data-testid="line-remove"
                    onClick={() => onRemove(line)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {more > 0 && <p class="co-small">And {more} more kinds of pieces.</p>}
    </div>
  );
}
