/**
 * Site-wide client behaviour: delegated "Add to cart" + toast.
 * Extracted to a typed module so it compiles as TypeScript unambiguously.
 */
import './entry';
import { PAYLINK_OPEN } from '../components/paylink/open';
import { STATUS_OPEN } from '../components/status/open';
import { REQUESTS_OPEN } from '../components/request/open';

const bag = import('./add-to-bag');
const adders = () => document.querySelectorAll<HTMLButtonElement>('.add-to-cart');
// The way to order without the button (products/[slug].astro). It shows by itself when nothing of this file runs.
const help = document.getElementById('add-help');
// The button is off in the page until a tap can do something. Also after a failure: then a tap says so.
bag.then(
  () => {
    adders().forEach((b) => (b.disabled = false));
    // Already on the screen: it stays, nothing moves away under a finger.
    if (help && getComputedStyle(help).visibility === 'hidden') help.dataset.state = 'off';
  },
  () => {
    adders().forEach((b) => (b.disabled = false));
    if (help) help.dataset.state = 'on';
  },
);

const toast = document.getElementById('toast');
let t: ReturnType<typeof setTimeout>;

/** `name` is cut to one line when it is long; the words after it always show. */
function showToast(msg: string, name = '') {
  if (!toast) return;
  const parts = [name, msg].filter(Boolean).map((text) => Object.assign(document.createElement('span'), { textContent: text }));
  if (name) {
    parts[0].className = 'min-w-0 truncate';
    parts[1].className = 'flex-none';
  }
  toast.replaceChildren(...parts.flatMap((part) => [part, ' ']).slice(0, -1));
  toast.classList.remove('opacity-0', 'translate-y-3');
  clearTimeout(t);
  t = setTimeout(() => toast.classList.add('opacity-0', 'translate-y-3'), name ? 1600 : 4000); // without a name it says what went wrong
}

document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('.add-to-cart') as HTMLElement | null;
  if (!btn) return;
  bag
    .then(({ addToBag }) => {
      const result = addToBag(btn);
      if (result === 'choice') return;
      if (result === 'again') return again(btn);
      if (result === 'lost') {
        if (help) help.dataset.state = 'on';
        return showToast('This browser could not keep this piece.');
      }
      if (result !== 'added') return showToast(result);
      showToast('added to cart', btn.dataset.name);
      btn.dataset.added ??= btn.textContent!;
      btn.textContent = 'Added';
      again(btn);
    })
    .catch(() => showToast('That did not work. Please load the page again.'));
});

let calm: ReturnType<typeof setTimeout>;
/** The button is itself again when nobody has pressed it for this long. */
function again(btn: HTMLElement) {
  clearTimeout(calm);
  calm = setTimeout(() => {
    btn.textContent = btn.dataset.added!;
    delete btn.dataset.added;
  }, 600);
}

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
// The page behind a payment link, in the same way (PAYLINK_OPEN). The key goes out of the address here, not only when the
// next file has come (R-24). If that never comes, the page says so.
const paylink = PAYLINK_OPEN ? document.getElementById('paylink') : null;
if (paylink) {
  const { hash, search } = location;
  history.replaceState(null, '', location.pathname);
  import('../components/paylink/mount')
    .then((page) => page.start({ hash, search }))
    .catch(() => {
      paylink.hidden = true;
      document.getElementById('paylink-failed')!.hidden = false;
      // The link tapped again in this tab changes only the address, so the page has to load anew for it.
      window.onhashchange = () => location.reload();
      if (location.hash) location.reload();
    });
}
