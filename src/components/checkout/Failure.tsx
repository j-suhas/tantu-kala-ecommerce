/** No order yet: what was sent, Retry when it can help, and WhatsApp always. */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { inr } from '../../lib/format';
import type { OrderMessage } from '../../lib/whatsapp';
import { Notice, WhatsApp } from './parts';
import { splitMessage } from './view';

interface Props {
  /** Comes in place of `message`: the page has to be loaded again first. */
  problem: ComponentChildren;
  message: string;
  /** The order as it was sent. Null: nothing was sent, or this tab does not have it any more. */
  sent: OrderMessage | null;
  href: string;
  retry: boolean;
  /** Too many orders just now: WhatsApp is the way that works, so it comes first. */
  busy: boolean;
  /** The server may already have this order. */
  known: boolean;
  onRetry: () => void;
  onBack: () => void;
  onAnother: () => void;
  onDone: () => void;
}

/** The order as it was sent. */
export const SentOrder = ({ sent }: { sent: OrderMessage }) => (
  <dl class="co-facts" data-testid="sent-order">
    <div><dt>Name</dt><dd>{sent.name}</dd></div>
    {sent.city && <div><dt>City</dt><dd>{sent.city}</dd></div>}
    <div>
      <dt>Pieces</dt>
      <dd>{sent.items.map((i, n) => <span class="co-row" key={n}>{i.qty} × {i.name}</span>)}</dd>
    </div>
    {sent.total !== null && <div><dt>Total</dt><dd>{inr(sent.total)}</dd></div>}
  </dl>
);

export default function Failure({ problem, message, sent, href, retry, busy, known, onRetry, onBack, onAnother, onDone }: Props) {
  const [opened, setOpened] = useState(false);
  const [title, rest] = splitMessage(message);
  const again = retry && <button class={busy ? 'co-btn co-btn-second' : 'co-btn'} type="button" data-testid="retry" onClick={onRetry}>Try again</button>;
  return (
    <div class="co-narrow" data-testid="place-failed">
      {problem || <Notice title={title} problem>{rest}</Notice>}
      {sent && <SentOrder sent={sent} />}
      {!busy && again}
      <WhatsApp href={href} second={retry && !busy} testid="whatsapp-order" onOpen={() => setOpened(true)}>Send this order on WhatsApp</WhatsApp>
      {busy && again}
      {opened && (
        <button class="co-link" type="button" data-testid="sent-on-whatsapp" onClick={onDone}>I have sent it. Empty my cart</button>
      )}
      {known ? (
        <>
          <p>Is this another order, not the one you sent before?</p>
          <button class="co-link" type="button" data-testid="another-order" onClick={onAnother}>Yes, this is another order</button>
        </>
      ) : (
        <button class="co-link" type="button" data-testid="back-to-details" onClick={onBack}>Back to your cart and details</button>
      )}
    </div>
  );
}
