// What the tests of publishing share (PB-2). The dialogs and the web are made here, not in harness.mjs,
// because another branch changes that file.
import { NOON, readyScript, SETUP } from './harness.mjs';

export const KEYS = ['shipping.standard', 'shipping.freeAbove', 'giftWrap.fee', 'giftMessage.maxLength', 'cart.bulkPitchQty', 'cart.quoteAboveQty', 'offers.auto', 'offers.codes'];
const isGroup = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Settings as the owner would have them in the tab, [key, value] each, or null when a tab cannot hold them. */
export function rowsOf(settings) {
  if (!isGroup(settings)) return null;
  const rows = [];
  for (const [group, values] of Object.entries(settings)) {
    if (KEYS.some((k) => k.startsWith(`${group}.`))) {
      if (!isGroup(values)) return null;
      for (const [name, v] of Object.entries(values)) rows.push([`${group}.${name}`, v !== null && typeof v === 'object' ? JSON.stringify(v) : v]);
    } else if (isGroup(values)) for (const [name, v] of Object.entries(values)) rows.push([`${group}.${name}`, v]);
    else rows.push([group, Array.isArray(values) ? JSON.stringify(values) : values]);
  }
  return rows.filter(([, v]) => v !== undefined);
}
export function putSettings(s, settings) {
  for (const [key, value] of rowsOf(settings)) s.seed('Settings', { key, value: value ?? '', notes: '' });
  return s;
}
export function approve(s, over = {}) {
  s.seed('Reviews', { id: 'RV-260101-AAAA', key: 'k', payloadHash: 'h', ref: 'TK-260101-AAAA', createdAt: new Date(NOON), products: 'sample-rakhi-red', productSlug: 'sample-rakhi-red', rating: 5, text: 'Sample review text.', displayName: '', consent: true, photosFolderUrl: '', photoCount: 0, approved: true, ...over });
  return s;
}
export { NOON, readyScript, SETUP };
