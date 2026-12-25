/** After "I've paid". It never says that the payment is confirmed: a person checks each one (CHK-9). */
import type { ComponentChildren } from 'preact';
import { inr } from '../../lib/format';

/** `waiting`: the payment is not checked yet. If not, the order is further on, and those steps would no longer be true. */
export default function Claimed({ total, waiting, children }: { total: number; waiting: boolean; children: ComponentChildren }) {
  if (!waiting) return <><p>You don't need to pay anything now. If you have a question about it, ask us.</p>{children}</>;
  return (
    <>
      <h2>What happens next</h2>
      <ol class="co-steps" data-testid="next-steps">
        <li>We match your payment of {inr(total)} to this order.</li>
        <li>We start making your pieces. They are made to order.</li>
        <li>We send them by Speed Post, or another courier if it cannot reach you, and tell you on WhatsApp.</li>
      </ol>
      {children}
    </>
  );
}
