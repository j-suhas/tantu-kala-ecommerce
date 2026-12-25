/**
 * Site-wide client behaviour: delegated "Add to cart" + toast.
 * Extracted to a typed module so it compiles as TypeScript unambiguously.
 */
import { PAYLINK_OPEN } from '../components/paylink/open';
import { STATUS_OPEN } from '../components/status/open';
import { REQUESTS_OPEN } from '../components/request/open';
import { SITE } from '../config/site.mjs';
import { addItem } from '../lib/cart';

/** The new bag, while the switch in site.mjs does not say 'old'. */
const newBag = SITE.ordering === 'old' ? null : import('./add-to-bag');

const toast = document.getElementById('toast');
let t: ReturnType<typeof setTimeout>;

function showToast(msg: string) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('opacity-0', 'translate-y-3');
  clearTimeout(t);
  t = setTimeout(() => toast.classList.add('opacity-0', 'translate-y-3'), 1600);
}

// First-touch entry source, captured once per browsing session and stored in
// sessionStorage. Used only to enrich the owner's order-notification email
// (e.g. "came from Instagram"). External referrer host only — never a full URL.
// Values end up in the owner's email, and later in the order Sheet, so each is stripped to a safe set and cut short (SECURITY T5).
// A value never starts with - because a spreadsheet can read that as a formula.
const clean = (value: string | null) =>
  (value ?? '').replace(/[^A-Za-z0-9 ._\/-]/g, '').replace(/^[-\s]+/, '').slice(0, 80).trim();
try {
  const KEY = 'tk_entry';
  if (!sessionStorage.getItem(KEY)) {
    let ref = '';
    try {
      const r = document.referrer;
      if (r && new URL(r).host !== location.host) ref = clean(new URL(r).hostname);
    } catch {
      /* opaque/invalid referrer — leave blank */
    }
    const p = new URLSearchParams(location.search);
    const [source, medium, campaign, content] = ['source', 'medium', 'campaign', 'content'].map((k) =>
      clean(p.get(`utm_${k}`))
    );
    const utm = clean([source, medium, campaign].filter(Boolean).join('/'));
    const landing = clean(location.pathname);
    sessionStorage.setItem(KEY, JSON.stringify({ ref, utm, landing, source, medium, campaign, content }));
  }
} catch {
  /* storage blocked — signals are best-effort */
}

document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('.add-to-cart') as HTMLElement | null;
  if (!btn) return;
  if (newBag) {
    newBag
      .then((bag) => bag.addToBag(btn) && showToast(`${btn.dataset.name} added to cart`))
      .catch(() => showToast('That did not work. Please load the page again.'));
    return;
  }
  addItem(
    {
      slug: btn.dataset.slug!,
      name: btn.dataset.name!,
      price: Number(btn.dataset.price),
    },
    Number(btn.dataset.qty) || 1
  );
  showToast(`${btn.dataset.name} added to cart`);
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
