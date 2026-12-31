/**
 * The record of the last order on this phone, with what she said about it. `claimed` is there from her tap on "I've paid"
 * on, whatever became of the message, and goes only when she says that she has not paid. Everything that could ask her to
 * pay reads it here. The rules of the other fields are in checkout-store.ts.
 */
import { slot } from '../../lib/bag';
import { lastOrder, type LastOrder } from '../../lib/checkout-store';

/** `claimed`: when the message left that still waits for its answer; 0 when none is on its way. */
export type Order = LastOrder & { claimed?: number };

const KEY = 'tk_last_order_v2';
export const record = slot('localStorage', KEY);

/**
 * What this tab knows of `claimed`, by order number: it also counts after a visit to the bag, and when the record is of the
 * next order. So every news of another tab is taken from the news itself; the record may be gone when it comes.
 */
export const said: Record<string, number | undefined> = {};
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  try {
    const { ref, claimed } = JSON.parse(e.newValue!);
    if (Number.isFinite(claimed)) said[ref] = claimed;
  } catch {} // it was cleared, or is not ours
});

/** The checked record, with `claimed`, which `lastOrder` leaves out. */
export function keptOrder(now = Date.now()): Order | null {
  const order = lastOrder(now);
  const { ref, claimed } = record.get() ?? {};
  return order && ref === order.ref && Number.isFinite(claimed) ? { ...order, claimed } : order;
}

/** Only on the record of this order. If it cannot be written the record goes: no pay screen is better than paying twice. */
export function keep(ref: string, news: Pick<Order, 'claimed'> & Partial<Pick<Order, 'status'>>): void {
  const order = record.get();
  // What could not be written must not stand in front of a later record of another tab.
  if (order?.ref === ref && !record.set({ ...order, ...news }, true)) record.reread();
}
/** An answer takes at most 22 seconds (two tries). In this time no other tab may take back what she said. */
export const onItsWay = ({ claimed }: Order, now: number): boolean => !!claimed && Math.abs(now - claimed) < 30_000;
