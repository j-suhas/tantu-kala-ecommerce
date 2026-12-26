/**
 * How the visitor arrived, for `source` of `order.create`: the entry that src/scripts/entry.ts keeps in this tab, by
 * the rules of the contract. Best effort: what does not fit is left out, and nothing here stops an order.
 */
import { slot } from '../../lib/bag';
import type { OrderSource } from '../../lib/types';

const UTM = /^[A-Za-z0-9][A-Za-z0-9._~-]*$/;
/** Name in the entry, name in the message, rule and longest text (tests/contracts/contract.json). */
export const RULES: [string, keyof OrderSource, RegExp, number][] = [
  ['source', 'utmSource', UTM, 60],
  ['medium', 'utmMedium', UTM, 60],
  ['campaign', 'utmCampaign', UTM, 60],
  ['content', 'utmContent', UTM, 60],
  ['ref', 'referrerHost', /^[a-z0-9][a-z0-9.-]*$/, 100],
  ['landing', 'landingPath', /^\/[A-Za-z0-9/_-]*$/, 200],
];
/** Reads like a phone, an email or an order number: the same check as in the script. */
const PERSONAL = /@|(?:\d[\s.()/_-]*){10}|TK-\d{6}/i;

const entry = slot('sessionStorage', 'tk_entry');
/** The source of the first try, by the key of the order. Goes when that order is saved. */
const first = slot('localStorage', 'tk_checkout_source_v2');

/** Only what the contract allows. `name`: 0 reads the names of the entry, 1 those of the message. */
function allowed(from: any, name: 0 | 1): OrderSource {
  const out: OrderSource = {};
  for (const rule of RULES) {
    const [, to, text, max] = rule;
    const v = from?.[rule[name]];
    if (typeof v === 'string' && v.length <= max && text.test(v) && !PERSONAL.test(v)) out[to] = v;
  }
  return out;
}

/**
 * The script compares the whole message with the one it saved under this key. So a repeat, also from another tab
 * that came by another link, sends the source of the first try, or none if that had none.
 */
export function orderSource(key: string | null): OrderSource | undefined {
  let kept = first.get();
  if (key && kept?.key !== key) first.set((kept = { key, source: allowed(entry.get(), 0) }));
  const out = allowed(kept?.source, 1);
  return Object.keys(out).length ? out : undefined;
}

/** The order with this key is saved or given up. A source that another tab keeps for the next key stays. */
export function dropSource(key: string | undefined): void {
  if (first.get()?.key === key) first.clear();
}
