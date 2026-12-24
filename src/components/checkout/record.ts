/**
 * The record of the last order on this phone, with what she said about it. `claimed` is there from her tap on "I've paid"
 * on, whatever became of the message, and goes only when she says that she has not paid. Everything that could ask her to
 * pay reads it here. The rules of the other fields are in checkout-store.ts.
 */
import { slot } from '../../lib/bag';
import { lastOrder, type LastOrder } from '../../lib/checkout-store';

/** `claimed`: when the message left that still waits for its answer; 0 when none is on its way. */
export type Order = LastOrder & { claimed?: number };

export const record = slot('localStorage', 'tk_last_order_v2');

/** The checked record, with `claimed`, which `lastOrder` leaves out. */
export function keptOrder(now = Date.now()): Order | null {
  const order = lastOrder(now);
  const claimed = record.get()?.claimed;
  return order && Number.isFinite(claimed) ? { ...order, claimed } : order;
}

/** Only on the record of this order. If it cannot be written the record goes: no pay screen is better than paying twice. */
export function setClaimed(ref: string, claimed?: number): void {
  const order = record.get();
  if (order?.ref === ref) record.set({ ...order, claimed }, true);
}
/** An answer takes at most 22 seconds (two tries). In this time no other tab may take back what she said. */
export const onItsWay = ({ claimed }: Order, now: number): boolean => !!claimed && Math.abs(now - claimed) < 30_000;
