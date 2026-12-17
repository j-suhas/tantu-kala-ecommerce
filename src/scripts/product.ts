/**
 * Product-page interactions (CSP-safe module): quantity sync, share, and the
 * mobile sticky "Add to cart" bar. Loaded once from products/[slug].astro.
 */

import { MAX_QTY } from '../lib/cart';

const qty = document.getElementById('qty') as HTMLInputElement | null;
const addBtn = document.getElementById('add-btn') as HTMLElement | null;
const stickyBtn = document.getElementById('sticky-add') as HTMLElement | null;

// Keep both Add buttons' qty in sync with the number input. Whole pieces, 1 up to the stock.
function wholeQty(): number {
  const max = Number(qty?.max) || MAX_QTY;
  const n = Math.floor(Number(qty?.value));
  return Math.min(max, Math.max(1, Number.isFinite(n) ? n : 1));
}
function syncButtons(val: number) {
  if (addBtn) addBtn.dataset.qty = String(val);
  if (stickyBtn) stickyBtn.dataset.qty = String(val);
}
// While typing, the box is left alone. Snapping it to 1 mid-edit is what turned "clear, type 3"
// into 13. The box is tidied when the customer leaves it.
qty?.addEventListener('input', () => {
  if (qty.value.trim() !== '') syncButtons(wholeQty());
});
qty?.addEventListener('change', () => {
  const val = wholeQty();
  qty.value = String(val);
  syncButtons(val);
});
// Back and reload put the typed number back in the box without an input event; the buttons follow it.
function syncFromBox() {
  if (qty && qty.value.trim() !== '') syncButtons(wholeQty());
}
syncFromBox();
window.addEventListener('pageshow', syncFromBox);

// Share: native Web Share where available, else WhatsApp.
const shareBtn = document.getElementById('share-btn') as HTMLButtonElement | null;
shareBtn?.addEventListener('click', async () => {
  const url = location.href;
  const title = shareBtn.dataset.shareTitle || document.title;
  const text = `${title} — Tantu Kala`;
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
    } catch {
      /* user cancelled — do nothing */
    }
    return;
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
});

// Sticky mobile bar: reveal when the main Add button scrolls out of view.
const stickyBar = document.getElementById('sticky-bar');
if (stickyBar && addBtn && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    ([entry]) => stickyBar.classList.toggle('translate-y-full', entry.isIntersecting),
    { threshold: 0 },
  );
  io.observe(addBtn);
}
