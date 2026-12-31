export * from '../../../../e2e/bag-shop.mjs';
export { order, record, reopen, server, settled, claimed, amountsOf, noWayToPay, REF, TOTAL, front, HOUR } from '../../../../e2e/pay-shop.mjs';
export const SHOTS = 'test-results/b-shots';
/** What the translation of Chrome does: every text goes into two <font> elements, and the text node that was there leaves the page. */
export const translate = (page, grow = false) => page.evaluate((grow) => {
  const skip = (n) => n.parentElement.closest('script, style, font, [translate="no"], .notranslate, textarea');
  const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const all = [];
  while (it.nextNode()) if (it.currentNode.data.trim() && !skip(it.currentNode)) all.push(it.currentNode);
  for (const n of all) {
    const a = document.createElement('font'), b = document.createElement('font');
    b.textContent = grow ? n.data + n.data.slice(0, Math.ceil(n.data.length * 0.4)) : n.data;
    a.append(b); n.replaceWith(a);
  }
  return all.length;
}, grow);
