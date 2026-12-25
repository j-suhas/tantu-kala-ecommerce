/**
 * Site-wide client behaviour: delegated "Add to cart" + toast.
 * Extracted to a typed module so it compiles as TypeScript unambiguously.
 */
import './entry';
import { STATUS_OPEN } from '../components/status/open';
import { REQUESTS_OPEN } from '../components/request/open';

const bag = import('./add-to-bag');

const toast = document.getElementById('toast');
let t: ReturnType<typeof setTimeout>;

function showToast(msg: string) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('opacity-0', 'translate-y-3');
  clearTimeout(t);
  t = setTimeout(() => toast.classList.add('opacity-0', 'translate-y-3'), 1600);
}

document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('.add-to-cart') as HTMLElement | null;
  if (!btn) return;
  bag
    .then(({ addToBag }) => addToBag(btn) && showToast(`${btn.dataset.name} added to cart`))
    .catch(() => showToast('That did not work. Please load the page again.'));
});

// Fade product images in as they load (subtle skeleton feel). No-JS-safe: if this
// never runs, images are simply visible. Respects the reduce-motion setting.
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  document.querySelectorAll<HTMLImageElement>('img.img-fade').forEach((img) => {
    if (img.complete) return; // already loaded/cached — leave visible
    img.style.opacity = '0';
    // Fade opacity, but keep the hover `transform` transition matching Tailwind's
    // `transition` class (150ms) so the card zoom stays smooth, not mechanical.
    img.style.transition = 'opacity 0.45s ease, transform 0.15s cubic-bezier(0.4, 0, 0.2, 1)';
    const show = () => (img.style.opacity = '1');
    img.addEventListener('load', show, { once: true });
    img.addEventListener('error', show, { once: true });
  });
}

// The order status form. Started from here and not by a script of its page: Astro puts such a script into the build
// also while the page is closed (STATUS_OPEN).
if (STATUS_OPEN && document.getElementById('status')) void import('../components/status/mount');
// The custom and the bulk request form. Started from here and not by a script of their page: Astro puts such a script
// into the build also while the forms are closed (REQUESTS_OPEN). Each page loads its own form only.
if (REQUESTS_OPEN) {
  const form = document.getElementById('request');
  if (form) void (form.dataset.pieces ? import('../components/request/bulk-form') : import('../components/request/custom'));
}
