/**
 * An order from the cart of version 1, whose payment screen is gone. It kept the number and the amount on the phone, so a
 * customer who had not paid yet can still ask how. Shown for 3 days; after that the record is removed.
 * This file can go once nobody can have such an order any more: some days after the new cart went live.
 */
import { slot } from '../../lib/bag';
import { inr } from '../../lib/format';
import { whatsappLink } from '../../lib/whatsapp';

const kept = slot('localStorage', 'tk_last_order_v1');

/** Storage can hold anything: only a whole record that is not too old counts. */
export function oldOrder(record: any, now: number): { ref: string; total: number } | null {
  const { ref, payable, ts } = record ?? {};
  if (typeof ref !== 'string' || !/^TK-\d{4}-[0-9A-F]{4}$/.test(ref) || !Number.isInteger(payable) || payable <= 0) return null;
  const age = now - ts;
  return age >= -3_600_000 && age <= 72 * 3_600_000 ? { ref, total: payable } : null;
}

if (typeof document !== 'undefined') {
  const order = oldOrder(kept.get(), Date.now());
  const box = document.getElementById('old-order');
  if (order && box) {
    const total = inr(order.total);
    box.querySelector('strong')!.textContent = `Your order ${order.ref} for ${total}`;
    box.querySelector('a')!.href = whatsappLink(`Hello, I have a question about my order ${order.ref} for ${total}.`);
    box.dataset.order = order.ref; // CheckoutApp shows it, and only with the cart
  } else if (kept.get()) kept.clear();
}
