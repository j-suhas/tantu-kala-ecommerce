/**
 * What one tab may say about the order of another. Tabs share one key (src/lib/checkout-store.ts), so the order that
 * was saved under it can be another message than the one this tab sent. Only the same message is the same order.
 */
import { slot } from '../../lib/bag';

const keys = slot('localStorage', 'tk_checkout_key_v2');
const tab = slot('sessionStorage', 'tk_checkout_v2');
export const SAVED_KEY = 'tk_checkout_saved_v2';
/** Has a message of any tab gone out that has no answer yet? */
export const waits = (): boolean => keys.get()?.firstSent !== undefined;
/** Written by the tab that got the answer: the key, and a check number of the message. Not her details. */
const saved = slot('localStorage', SAVED_KEY);

const left = slot('sessionStorage', 'tk_left_order_v2');
/** The unpaid order she left for the cart. For a day the cart then stays in this tab, also after a load, and links to the order. */
export const wentBack = {
  set: (ref: string): void => void left.set({ ref, at: Date.now() }),
  clear: left.clear,
  /** Phones keep a tab for days, so after a day the order comes first again. */
  isTo: (ref: string): boolean => {
    const it = left.get();
    return it?.ref === ref && Date.now() - it.at < 24 * 3_600_000;
  },
};

/** The number of the order this tab placed, until she uses a way to pay: up to then a load says no more than it did before. */
export const justPlaced = slot('sessionStorage', 'tk_just_placed_v2');

/** What this tab sent. Without `sum` it was refused. */
export interface Sent {
  key: string;
  sum?: number;
}

/** 32 bits, with the key in it: enough to tell two messages apart, not enough to find out what one says. */
function sumOf(key: string, payload: unknown): number {
  const text = key + JSON.stringify(payload);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export const messageOf = ({ key, payload }: { key: string; payload?: unknown }): Sent => ({
  key,
  ...(payload !== undefined && { sum: sumOf(key, payload) }),
});

/** From storage, so also after a load and when the order is saved by now. */
export function storedMessage(): Sent | undefined {
  const sent = tab.get()?.sent;
  return typeof sent?.key === 'string' ? messageOf(sent) : undefined;
}

export const markSaved = (sent: Sent): void => void saved.set(sent, true);

/** Is there an order under the key of this message, and is it this message? */
export function outcome(sent: Sent | undefined): 'open' | 'same' | 'other' {
  const done = keys.get()?.done;
  if (!sent || !Array.isArray(done) || !done.includes(sent.key)) return 'open';
  const it = saved.get();
  return sent.sum !== undefined && it?.key === sent.key && it.sum === sent.sum ? 'same' : 'other';
}
