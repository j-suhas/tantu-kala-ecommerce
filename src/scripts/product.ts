/**
 * Product-page interactions (CSP-safe module): quantity box, the plus and minus buttons
 * (shown only when this script runs). Loaded once from products/[slug].astro.
 * The Add to cart click itself is handled by the shared cart script.
 */

import { MAX_QTY } from '../lib/bag';

const qty = document.getElementById('qty') as HTMLInputElement | null;
const addBtn = document.getElementById('add-btn') as HTMLElement | null;
const dec = document.getElementById('qty-dec') as HTMLButtonElement | null;
const inc = document.getElementById('qty-inc') as HTMLButtonElement | null;

// Keep the Add button's qty in sync with the number input. Whole pieces, 1 up to the stock.
function wholeQty(): number {
  const max = Number(qty?.max) || MAX_QTY;
  const n = Math.floor(Number(qty?.value));
  return Math.min(max, Math.max(1, Number.isFinite(n) ? n : 1));
}
function syncButtons(val: number) {
  if (addBtn) addBtn.dataset.qty = String(val);
  if (dec) dec.disabled = val <= 1;
  if (inc) inc.disabled = val >= (Number(qty?.max) || MAX_QTY);
}
// While typing, the box is left alone. Snapping it to 1 mid-edit is what turned "clear, type 3"
// into 13. The box is tidied when the customer leaves it.
qty?.addEventListener('input', () => {
  if (qty.value.trim() !== '') syncButtons(wholeQty());
});
// A number box refuses the digits of a Hindi or Marathi keyboard, and the press would then add another number. Chromium
// tells the digit in `beforeinput`. WebKit tells it only in `keydown`; afterwards `data` is empty, and the box keeps its number.
function digit(e: Event, typed: string | null) {
  if (typed && !/^[०-९]+$/.test(typed)) return;
  e.preventDefault();
  if (typed) document.execCommand('insertText', false, typed.replace(/./g, (d) => String(d.charCodeAt(0) - 0x966)));
}
qty?.addEventListener('keydown', (e) => digit(e, e.key || 'none'));
qty?.addEventListener('beforeinput', (e) => {
  if (e.inputType === 'insertText') digit(e, e.data);
});
qty?.addEventListener('change', () => {
  const val = wholeQty();
  qty.value = String(val);
  syncButtons(val);
});
function step(delta: number) {
  if (!qty) return;
  const val = Math.min(Number(qty.max) || MAX_QTY, Math.max(1, wholeQty() + delta));
  qty.value = String(val);
  syncButtons(val);
}
dec?.addEventListener('click', () => step(-1));
inc?.addEventListener('click', () => step(1));
if (dec) dec.hidden = false;
if (inc) inc.hidden = false;

// A small photo moves the strip. As a plain link it would also add a step for the Back button with every press.
document.querySelector('.thumbs')?.addEventListener('click', (e) => {
  const small = (e.target as Element).closest('a');
  const photo = small && document.getElementById(small.hash.slice(1));
  if (!photo) return;
  e.preventDefault();
  // The strip only. The page stays, so the small photos are still under her finger.
  const strip = photo.parentElement!;
  strip.scrollLeft += photo.getBoundingClientRect().left - strip.getBoundingClientRect().left;
});

// Back and reload put the typed number back in the box without an input event; the buttons follow it.
function syncFromBox() {
  if (qty && qty.value.trim() !== '') syncButtons(wholeQty());
}
syncFromBox();
window.addEventListener('pageshow', syncFromBox);
