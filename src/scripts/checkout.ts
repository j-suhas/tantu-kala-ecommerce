/**
 * Cart + checkout controller for /cart. Extracted to a typed module so it is
 * unambiguously compiled as TypeScript (rather than an inline <script>).
 */
import {
  getCart,
  setQty,
  removeItem,
  subtotal as calcSubtotal,
  itemCount,
  clearCart,
  setCart,
  MAX_QTY,
  CART_EVENT,
  type CartChangeDetail,
  type CartItem,
} from "../lib/cart";
import {
  makeOrderRef,
  orderText,
  recordOrder,
  claimPaid,
  type OrderPayload,
  type OrderSignals,
} from "../lib/order";
import { autoCoupon } from "../lib/coupon";
import { upiLink } from "../lib/upi";
import { payablePrice } from "../lib/pricing";
import { products } from "../data/products";
import { SITE } from "../config/site.mjs";

const sym = SITE.currencySymbol;
const money = (n: number) => sym + n.toLocaleString("en-IN");
const $ = (id: string) => document.getElementById(id)!;
const LAST_ORDER_KEY = "tk_last_order_v1";

// Pay-screen state used by the "I've completed the payment" confirmation step.
let currentRef = ""; // the order ref currently shown on the pay screen
let currentPayable = 0; // amount shown on the pay screen (for the copy-amount button)
let placedSummary = ""; // one-line summary shown on the "order placed" screen
let claimed = false; // guards the claim POST against double taps

// Validation patterns — mirrored server-side in apps-script/Code.gs (validateOrder).
// Keep the two in sync (tests/unit/name-rule.test.mjs). Name = letters and their vowel marks in
// any script (Devanagari and Tamil matras are marks, not letters), the zero-width joiners Marathi
// conjuncts use, space/dot/apostrophes/hyphen (D'Souza, Rai-Kumar); blocks digits/@/<> junk.
const NAME_RE = /^[\p{L}][\p{L}\p{M}\u200C\u200D\s.'\u2019-]{1,49}$/u;
const PHONE_RE = /^[6-9]\d{9}$/;
const PINCODE_RE = /^[1-9]\d{5}$/;

const emptyEl = $("empty");
const cartSection = $("cart-section");
const paySection = $("pay-section");
const itemsEl = $("cart-items");

const stockOf: Record<string, number> = {};
for (const p of products)
  if (p.status === "available" && typeof p.stock === "number")
    stockOf[p.slug] = p.stock;

const imageOf: Record<string, string> = {};
for (const p of products) imageOf[p.slug] = p.image;

let paid = false;

function shippingFor(sub: number): number {
  const { flat, freeAbove } = SITE.shipping;
  if (freeAbove && sub >= freeAbove) return 0;
  return flat || 0;
}

interface Totals {
  sub: number;
  coupon: ReturnType<typeof autoCoupon>;
  ship: number;
  payable: number;
}
function computeTotals(): Totals {
  const sub = calcSubtotal(getCart());
  const coupon = autoCoupon(sub);
  const ship = shippingFor(sub);
  const payable = sub - (coupon ? coupon.discount : 0) + ship;
  return { sub, coupon, ship, payable };
}

/** Build one cart row with the DOM API (no innerHTML). */
function cartRow(it: {
  slug: string;
  name: string;
  price: number;
  qty: number;
}): HTMLLIElement {
  const cap = stockOf[it.slug];
  const li = document.createElement("li");
  // flex-wrap: at large text sizes the quantity box and Remove drop to a second line, not off the card.
  li.className = "ct-card ct-row";

  const info = document.createElement("div");
  // min() keeps the minimum below the card's width: a fixed rem minimum grows with the text size.
  info.className = "ct-row-info";
  const nameP = document.createElement("p");
  nameP.className = "ct-row-name";
  nameP.textContent = it.name;
  const priceP = document.createElement("p");
  priceP.className = "ct-row-price";
  priceP.textContent = `${money(it.price)} each`;
  info.append(nameP, priceP);

  const qty = document.createElement("input");
  qty.type = "number";
  qty.min = "1";
  qty.max = String(cap || MAX_QTY);
  qty.value = String(it.qty);
  qty.dataset.slug = it.slug;
  qty.setAttribute("aria-label", `Quantity for ${it.name}`);
  qty.className = "qty ct-qty";

  const remove = document.createElement("button");
  remove.dataset.slug = it.slug;
  // Darker terracotta for small text (D-89, DESIGN.md); 44 px tall tap target.
  remove.className = "remove ct-remove";
  remove.textContent = "Remove";
  remove.setAttribute("aria-label", `Remove ${it.name}`);

  const thumb = document.createElement("img");
  thumb.src = `/images/products/${imageOf[it.slug] || it.slug + ".jpg"}`;
  thumb.alt = it.name;
  thumb.width = 48;
  thumb.height = 48;
  thumb.loading = "lazy";
  thumb.className = "ct-thumb";

  li.append(thumb, info, qty, remove);
  return li;
}

function renderShipping(sub: number, ship: number) {
  const el = $("shipping");
  el.replaceChildren();
  const strike = SITE.shipping.strikethroughFrom;
  if (ship === 0) {
    $("free-ship-badge").classList.remove("hidden");
    const overNote =
      SITE.shipping.freeAbove && sub >= SITE.shipping.freeAbove
        ? ` over ${money(SITE.shipping.freeAbove)}`
        : "";
    if (strike) {
      const was = document.createElement("span");
      was.className = "line-through text-charcoal mr-1";
      was.textContent = money(strike);
      el.appendChild(was);
    }
    const free = document.createElement("span");
    free.className = "text-text-sage font-semibold";
    free.textContent = `FREE${overNote}`;
    el.appendChild(free);
  } else {
    $("free-ship-badge").classList.add("hidden");
    el.textContent = money(ship);
  }
}

/** Recompute + redraw subtotal/coupon/shipping/total (no item-list rebuild). */
function renderTotals() {
  const { sub, coupon, ship } = computeTotals();
  $("subtotal").textContent = money(sub);

  if (coupon) {
    $("coupon-row").classList.remove("hidden");
    $("coupon-label").textContent = coupon.label;
    $("coupon-amount").textContent = "-" + money(coupon.discount);
  } else {
    $("coupon-row").classList.add("hidden");
  }

  renderShipping(sub, ship);
  const payable = sub - (coupon ? coupon.discount : 0) + ship;
  const totalStr = money(payable);
  $("total").textContent = totalStr;
  $("total").dataset.payable = String(payable); // what is on screen; submit checks it
  const stickyTotal = document.getElementById("sticky-total");
  if (stickyTotal) stickyTotal.textContent = totalStr;

  // "Add ₹X more to unlock the coupon" nudge (only when below the lowest tier).
  const tiers = SITE.coupons?.autoOrderValue ?? [];
  const tier = tiers.length
    ? [...tiers].sort((a, b) => a.minSubtotal - b.minSubtotal)[0]
    : null;
  const nudge = $("coupon-nudge");
  if (tier && !coupon && sub < tier.minSubtotal) {
    nudge.textContent = `Add ${money(tier.minSubtotal - sub)} more to get an extra ${tier.percentOff}% off.`;
    nudge.classList.remove("hidden");
  } else {
    nudge.classList.add("hidden");
  }
}

function renderCart() {
  if (paid) return;
  const items = getCart();
  if (items.length === 0) {
    emptyEl.classList.remove("hidden");
    cartSection.classList.add("hidden");
    return;
  }
  emptyEl.classList.add("hidden");
  cartSection.classList.remove("hidden");

  itemsEl.replaceChildren(...items.map(cartRow));
  renderTotals();
}

// Editing a qty field must NOT rebuild the item list — replaceChildren() would
// destroy and recreate the very <input> being typed into, stealing focus/cursor
// on every keystroke (the "cursor disappears" bug). So a qty edit only updates
// totals; the list is rebuilt only for add/remove. Which happened is read off
// the event's `cause` (set in lib/cart.ts), not a local flag here — so it stays
// correct even if another code path starts emitting the same event.

/** Clamp a raw qty-field value to [1, cap] (cap = Infinity if uncapped).
 *  Empty/non-numeric input falls back to 1 — shared by the input and
 *  focusout handlers so the bounds logic only lives in one place. */
function clampQty(raw: string, cap: number): number {
  const n = Math.floor(Number(raw)); // whole pieces
  return Math.min(cap, Math.max(1, Number.isFinite(n) ? n : 1));
}

itemsEl.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (!el.classList.contains("qty")) return;
  const raw = el.value.trim();
  // Let the field sit empty while the user is mid-clear/retype (e.g. backspacing
  // "1" to type "3" on mobile, where there's no up/down stepper). Snapping to 1
  // here is what previously made it impossible to type past 1.
  if (raw === "") return;
  const cap = Number(el.max) || MAX_QTY;
  const q = clampQty(raw, cap);
  setQty(el.dataset.slug!, q);
});

// Commit on blur: snap the visible value to the clamped quantity (handles a
// field left empty, or a multi-digit value that exceeded the stock cap).
itemsEl.addEventListener("focusout", (e) => {
  const el = e.target as HTMLInputElement;
  if (!el.classList.contains("qty")) return;
  if (el.value.trim() === "") {
    // Left empty: keep what the bag holds. Snapping to 1 would change the total under the
    // customer's finger as they tap Place order.
    el.value = String(getCart().find((i) => i.slug === el.dataset.slug)?.qty ?? 1);
    return;
  }
  const cap = Number(el.max) || MAX_QTY;
  const q = clampQty(el.value, cap);
  if (el.value !== String(q)) el.value = String(q);
  setQty(el.dataset.slug!, q);
});

itemsEl.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest(".remove") as HTMLElement | null;
  if (!el) return;
  removeItem(el.dataset.slug!);
  // A keyboard user would otherwise lose their place: the row they were on is gone.
  if ((e as MouseEvent).detail === 0) {
    const next = itemsEl.querySelector<HTMLElement>(".remove");
    if (next) next.focus({ preventScroll: true });
    else {
      emptyEl.setAttribute("tabindex", "-1");
      emptyEl.focus({ preventScroll: true });
    }
  }
});
window.addEventListener(CART_EVENT, ((e: CustomEvent<CartChangeDetail>) => {
  if (e.detail?.cause === "qty") {
    renderTotals(); // qty edit — totals only, keep the input focused
    return;
  }
  if (e.detail?.cause === "sync") {
    // Another tab changed the bag: check what arrived the same way as on page load.
    const notes = reconcileCart();
    renderCart();
    if (notes.length) showCartNote(...notes);
    return;
  }
  renderCart();
}) as EventListener);

// ---- Validation ----
function fieldEl(field: string): HTMLInputElement | null {
  const sel =
    field === "pincode"
      ? "#pincode"
      : field === "city"
        ? "#city"
        : `[name=${field}]`;
  return document.querySelector(sel);
}
function fieldVal(field: string): string {
  return (fieldEl(field)?.value ?? "").trim();
}
function showErr(field: string, msg: string) {
  const el = document.getElementById("err-" + field);
  if (el) {
    el.textContent = msg;
    el.classList.remove("hidden");
  }
  const input = fieldEl(field);
  input?.setAttribute("aria-invalid", "true");
  input?.setAttribute("aria-describedby", "err-" + field);
}
function clearErr(field: string) {
  document.getElementById("err-" + field)?.classList.add("hidden");
  const input = fieldEl(field);
  input?.removeAttribute("aria-invalid");
  input?.removeAttribute("aria-describedby");
}
function normPhone(raw: string): string {
  let d = (raw || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

/** Validate one field, showing/clearing its inline error. Returns true if valid. */
function validateField(field: string): boolean {
  const v = fieldVal(field);
  let msg = "";
  if (field === "name") {
    if (!NAME_RE.test(v)) msg = "Enter your name (2–50 letters).";
  } else if (field === "phone") {
    if (!PHONE_RE.test(normPhone(v)))
      msg = "Enter a valid 10-digit Indian mobile number.";
  } else if (field === "address") {
    if (v.length < 10) msg = "Please enter your full delivery address.";
  } else if (field === "pincode") {
    if (!PINCODE_RE.test(v)) msg = "Enter a valid 6-digit pincode.";
  } else if (field === "city") {
    if (v.length < 2) msg = "Enter your city / district.";
  }
  if (msg) {
    showErr(field, msg);
    return false;
  }
  clearErr(field);
  return true;
}

const FIELDS = ["name", "phone", "address", "pincode", "city"];
// Validate each field the moment the user leaves it.
FIELDS.forEach((f) =>
  fieldEl(f)?.addEventListener("blur", () => validateField(f)),
);
// A field that showed an error is checked again as it is edited, so the error goes while the
// customer types. If it went only on blur, the form would shift under the finger that taps
// Place order next, and that first tap would land on the form (seen in WebKit).
FIELDS.forEach((f) =>
  fieldEl(f)?.addEventListener("input", () => {
    if (fieldEl(f)?.hasAttribute("aria-invalid")) validateField(f);
  }),
);

// Form-fill timing (a very fast fill = bot-like). Stamped on the first real
// interaction with the checkout form.
let firstInteraction = 0;
["focusin", "input"].forEach((ev) =>
  $("checkout-form").addEventListener(ev, () => {
    if (!firstInteraction) firstInteraction = Date.now();
  }),
);

/** Gather non-PII technical signals for the owner's notification email. */
function collectSignals(): OrderSignals {
  let entry = { ref: "", utm: "", landing: "" };
  try {
    const raw = sessionStorage.getItem("tk_entry");
    if (raw) entry = { ...entry, ...JSON.parse(raw) };
  } catch {}
  let tz = "";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {}
  return {
    ua: navigator.userAgent || "",
    lang: navigator.language || "",
    tz,
    screen: `${screen.width}x${screen.height}`,
    fillMs: firstInteraction ? Date.now() - firstInteraction : 0,
    entryRef: entry.ref || "",
    utm: entry.utm || "",
    landing: entry.landing || "",
  };
}

$("checkout-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  // honeypot — a filled hidden "company" means a bot; stop silently.
  if (
    (
      document.querySelector("[name=company]") as HTMLInputElement | null
    )?.value.trim()
  )
    return;

  const bad = FIELDS.filter((f) => !validateField(f));
  if (bad.length) {
    // Bring the first problem into view and put the cursor there.
    const first = fieldEl(bad[0]);
    first?.scrollIntoView({ block: "center" });
    first?.focus({ preventScroll: true });
    return;
  }

  const name = fieldVal("name");
  const phone = normPhone(fieldVal("phone"));
  const address = fieldVal("address");
  const pincode = fieldVal("pincode");
  const city = fieldVal("city");
  const state =
    (
      document.getElementById("state") as HTMLInputElement | null
    )?.value.trim() ?? "";
  const note =
    (
      document.querySelector("[name=note]") as HTMLInputElement | null
    )?.value.trim() ?? "";

  const items = getCart();
  if (items.length === 0) return;
  const { sub, coupon, ship, payable } = computeTotals();
  // Hard rule 5: record exactly the total the customer is looking at. If the bag changed since it
  // was drawn (another tab, an old bag), draw it again and let them look before they order.
  if (String(payable) !== $("total").dataset.payable) {
    renderCart();
    showCartNote("Your cart changed. Check the total, then place your order.");
    $("cart-note").scrollIntoView({ block: "center", behavior: "smooth" });
    return;
  }
  const ref = makeOrderRef();

  const payload: OrderPayload = {
    ref,
    createdAt: new Date().toISOString(),
    items,
    itemCount: itemCount(items),
    subtotal: sub,
    coupon: coupon
      ? {
          percentOff: coupon.percentOff,
          label: coupon.label,
          discount: coupon.discount,
        }
      : null,
    shipping: ship,
    payable,
    customer: {
      name,
      phone: "+91" + phone,
      address,
      pincode,
      city,
      state,
      note,
    },
    signals: collectSignals(),
  };

  const btn = $("submit-btn") as HTMLButtonElement;
  btn.disabled = true;
  btn.textContent = "Placing order…";
  // Record in the background (best-effort) and show the pay screen IMMEDIATELY —
  // never make the customer wait on a slow/cold Apps Script webhook.
  void recordOrder(payload);
  completeOrder(payload, payable);
});

// ---- Payment screen ----
// Persist only the minimum needed to re-open the pay screen — NO customer PII.
interface StoredOrder {
  ref: string;
  payable: number;
  ts: number;
  claimed?: boolean; // the customer tapped "I've completed the payment"
}
function saveLastOrder(ref: string, payable: number) {
  try {
    localStorage.setItem(
      LAST_ORDER_KEY,
      JSON.stringify({ ref, payable, ts: Date.now() } as StoredOrder),
    );
  } catch {}
}
function loadLastOrder(): StoredOrder | null {
  try {
    const raw = localStorage.getItem(LAST_ORDER_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as StoredOrder;
    // storage is the customer's own and can hold anything: only a whole, sane record is used
    if (typeof v.ref !== "string" || !v.ref || !Number.isFinite(v.payable) || v.payable <= 0) return null;
    if (Date.now() - (Number(v.ts) || 0) > 24 * 3600_000) return null;
    return v;
  } catch {
    return null;
  }
}

/** Remember that this order was claimed paid, so a reload shows the thank-you, not the UPI screen. */
function markStoredClaimed() {
  const v = loadLastOrder();
  // Only the order this screen is showing: another tab may have placed a newer one.
  if (!v || v.ref !== currentRef) return;
  try {
    localStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ ...v, claimed: true }));
  } catch {}
}

function renderPayScreen(ref: string, total: number, waText: string) {
  paid = true;
  currentRef = ref;
  claimed = false;
  cartSection.classList.add("hidden");
  emptyEl.classList.add("hidden");
  document.getElementById("cart-note")?.classList.add("hidden");
  paySection.classList.remove("hidden");
  // Ensure we start on the "pay now" view, not a stale "placed" view.
  document.getElementById("pay-active")?.classList.remove("hidden");
  document.getElementById("placed")?.classList.add("hidden");
  // The pay screen appears under the thumb that tapped Place order. A quick second tap would land
  // on "I've completed the payment", so that button waits a moment. Nobody has paid in under a second.
  const paidBtn = document.getElementById("ive-paid") as HTMLButtonElement | null;
  if (paidBtn) {
    paidBtn.disabled = true;
    setTimeout(() => (paidBtn.disabled = false), 900);
  }
  document.getElementById("sticky-pay")?.classList.add("translate-y-full");

  $("pay-amount").textContent = money(total);
  $("pay-amount-2").textContent = money(total);
  $("pay-ref").textContent = "#" + ref;
  document
    .querySelectorAll(".pay-ref-inline")
    .forEach((el) => (el.textContent = "#" + ref));

  const uri = upiLink(total, ref);
  $("pay-amount-3").textContent = money(total);
  currentPayable = total;

  // The "Pay to UPI ID" panel is always the reliable method (works on every app
  // and for any amount — no same-device ₹2,000 cap).
  document.getElementById("pay-by-id")?.classList.remove("hidden");

  // Drive tap-visibility + QR caption off the SAME breakpoint the CSS layout uses
  // (Tailwind `sm` = 640px), so the order and the behaviour never diverge.
  const mobile = window.matchMedia("(max-width: 639.98px)").matches;
  ($("upi-btn") as HTMLAnchorElement).href = uri;
  document.getElementById("tap-pay")?.classList.toggle("hidden", !mobile);

  // QR now shows on both: primary "scan with your phone" on desktop, and a
  // "scan from another phone" escape hatch on mobile (bypasses the same-device
  // cap). The ~30 kB QR lib stays lazy — loaded only once the pay screen renders.
  const caption = document.getElementById("qr-caption");
  if (caption)
    caption.textContent = mobile
      ? "Or scan from another phone (works for any amount)"
      : "Scan with GPay / PhonePe / Paytm / any UPI app";
  $("upi-qr-wrap").classList.remove("hidden");
  void import("qrcode")
    .then(({ default: QRCode }) =>
      QRCode.toCanvas($("upi-qr"), uri, { width: 220, margin: 1 }, () => {}),
    )
    .catch(() => {
      const wrap = $("upi-qr-wrap");
      wrap.textContent =
        "Couldn't load the QR — please pay to the UPI ID shown on this page.";
      wrap.classList.add("ct-p", "ct-center");
    });

  const wa = $("wa-confirm") as HTMLAnchorElement;
  wa.href = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(waText)}`;
}

/** Fresh order: full WhatsApp message, then persist (ref+amount only) and clear cart. */
function completeOrder(o: OrderPayload, total: number) {
  window.scrollTo({ top: 0, behavior: "smooth" });
  placedSummary = `Order #${o.ref} · ${o.itemCount} item${o.itemCount > 1 ? "s" : ""} · ${money(total)}`;
  renderPayScreen(
    o.ref,
    total,
    orderText(o) + `\nI'm paying / have paid via UPI.`,
  );
  saveLastOrder(o.ref, total);
  clearCart();
  // Move screen-reader and keyboard users to the payment screen.
  document.getElementById("pay-heading")?.focus({ preventScroll: true });
}

/** Restored order (page refresh): only ref + amount survive, so use a generic message. */
function restoreOrder(s: StoredOrder) {
  placedSummary = `Order #${s.ref} · ${money(s.payable)}`;
  renderPayScreen(
    s.ref,
    s.payable,
    `Hi, I'd like to confirm my Tantu Kala order #${s.ref} (${money(s.payable)}). I'm paying via UPI.`,
  );
  if (s.claimed) {
    claimed = true;
    showPlaced();
  }
}

// Copy to clipboard with inline feedback on the shared #copied indicator. Works
// even where the Clipboard API is blocked (old / in-app browsers like Instagram's):
// the UPI ID and amount are selectable text, so we tell the user to select manually
// rather than leaving the button feeling dead.
function copyFeedback(text: string) {
  const el = document.getElementById("copied");
  const flash = (msg: string, ms: number) => {
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    setTimeout(() => {
      el.classList.add("hidden");
      el.textContent = "Copied ✓";
    }, ms);
  };
  if (!navigator.clipboard) {
    flash("Couldn’t copy — select it manually", 2500);
    return;
  }
  navigator.clipboard.writeText(text).then(
    () => flash("Copied ✓", 1500),
    () => flash("Couldn’t copy — select it manually", 2500),
  );
}
$("copy-vpa").addEventListener("click", () => copyFeedback(SITE.upi.vpa));
document
  .getElementById("copy-amt")
  ?.addEventListener("click", () => copyFeedback(String(currentPayable)));

function goNewOrder() {
  try {
    localStorage.removeItem(LAST_ORDER_KEY);
  } catch {}
  window.location.href = "/";
}
$("new-order").addEventListener("click", goNewOrder);
document.getElementById("new-order-2")?.addEventListener("click", goNewOrder);

// "I've completed the payment" → tell the sheet, show the thank-you screen.
// Payment is still verified manually by the owner before dispatch; this only
// flips the sheet row to CLAIMED PAID so they know to look.
document.getElementById("ive-paid")?.addEventListener("click", () => {
  if (claimed) return;
  claimed = true;
  // The thank-you view is shorter than the pay screen, so a footer link can land under the thumb.
  // A quick second tap must not follow it: that would leave the page before the claim reaches the sheet.
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  document.addEventListener("click", swallow, true);
  setTimeout(() => document.removeEventListener("click", swallow, true), 700);
  void claimPaid(currentRef);
  markStoredClaimed();
  showPlaced();
  window.scrollTo({ top: 0, behavior: "smooth" });
  celebrate();
});

/** The thank-you view: shared by the "I've paid" tap and a reload after it. */
function showPlaced() {
  const summaryEl = document.getElementById("placed-summary");
  if (summaryEl) summaryEl.textContent = placedSummary;
  const waPlaced = document.getElementById(
    "wa-placed",
  ) as HTMLAnchorElement | null;
  const waConfirm = document.getElementById(
    "wa-confirm",
  ) as HTMLAnchorElement | null;
  if (waPlaced && waConfirm) waPlaced.href = waConfirm.href;

  document.getElementById("pay-active")?.classList.add("hidden");
  document.getElementById("placed")?.classList.remove("hidden");
}

// Word-of-mouth: share the shop. Web Share API where available, WhatsApp fallback.
document.getElementById("share-tk")?.addEventListener("click", async () => {
  const shareData = {
    title: SITE.name,
    text: "Handmade crochet rakhis & gifts from Tantu Kala 🧶",
    url: SITE.url,
  };
  try {
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }
  } catch {
    return; // user cancelled the share sheet — do nothing
  }
  window.open(
    `https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${shareData.url}`)}`,
    "_blank",
    "noopener",
  );
});

/** A short, festive confetti burst using the Web Animations API (CSP-safe: no
 *  inline <script>). Skipped entirely when the user prefers reduced motion. */
function celebrate() {
  if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  const colors = ["#E8873A", "#7A1F2B", "#B84A2E", "#5E7A4F", "#C9A227"];
  for (let i = 0; i < 70; i++) {
    const bit = document.createElement("div");
    const size = 6 + Math.random() * 6;
    bit.style.cssText =
      `position:fixed;top:-12px;left:${Math.random() * 100}vw;` +
      `width:${size}px;height:${size * 0.6}px;background:${colors[i % colors.length]};` +
      `z-index:60;pointer-events:none;border-radius:2px;`;
    document.body.appendChild(bit);
    const dur = 1900 + Math.random() * 1500;
    bit
      .animate(
        [
          { transform: "translateY(0) rotate(0deg)", opacity: 1 },
          {
            transform: `translateY(${window.innerHeight + 40}px) rotate(${540 + Math.random() * 360}deg)`,
            opacity: 1,
          },
        ],
        { duration: dur, easing: "cubic-bezier(.25,.6,.5,1)" },
      )
      .finished.finally(() => bit.remove());
  }
}

// ---- Pincode -> city/state (progressive enhancement; never blocks checkout) ----
const pinInput = document.getElementById("pincode") as HTMLInputElement | null;
const cityInput = document.getElementById("city") as HTMLInputElement | null;
const stateInput = document.getElementById("state") as HTMLInputElement | null;
const pinHint = document.getElementById("pin-hint");

let pinDebounce: ReturnType<typeof setTimeout> | undefined;
let pinCtrl: AbortController | null = null;
let pinSeq = 0; // guards against out-of-order responses
let lastGoodPin = ""; // only cache SUCCESSFUL lookups, so failures can retry
let cityAuto = false; // did WE fill city (vs the user)?
let stateAuto = false;

/** Lock City/State until a pincode lookup has settled (per requirement). Once a
    lookup completes — success OR failure — they unlock and stay editable. */
function setLocLocked(locked: boolean) {
  [cityInput, stateInput].forEach((el) => {
    if (!el) return;
    el.disabled = locked;
    el.classList.toggle("bg-charcoal/5", locked);
    el.classList.toggle("cursor-not-allowed", locked);
  });
}
setLocLocked(true);

function setHint(text: string, tone: "info" | "ok" | "warn") {
  if (!pinHint) return;
  pinHint.textContent = text;
  pinHint.classList.remove("hidden", "text-text-sage", "text-charcoal", "text-text-terracotta");
  pinHint.classList.add(
    tone === "ok"
      ? "text-text-sage"
      : tone === "warn"
        ? "text-text-terracotta"
        : "text-charcoal",
  );
}

// If the user edits city/state themselves, stop auto-overwriting it.
cityInput?.addEventListener("input", (e) => {
  if (e.isTrusted) cityAuto = false;
});
stateInput?.addEventListener("input", (e) => {
  if (e.isTrusted) stateAuto = false;
});

function pinDigits(): string {
  return (pinInput?.value || "").replace(/\D/g, "").slice(0, 6);
}

pinInput?.addEventListener("input", () => {
  clearTimeout(pinDebounce);
  if (pinDigits().length !== 6) {
    pinHint?.classList.add("hidden");
    return;
  }
  pinDebounce = setTimeout(runPinLookup, 350); // wait for typing to settle
});
pinInput?.addEventListener("blur", () => runPinLookup());

async function runPinLookup() {
  const pin = pinDigits();
  if (pin.length !== 6 || pin === lastGoodPin) return;

  pinCtrl?.abort(); // cancel any in-flight request
  const ctrl = new AbortController();
  pinCtrl = ctrl;
  const seq = ++pinSeq;
  setHint("Looking up pincode…", "info");

  const timer = setTimeout(() => ctrl.abort(), 5000); // give up after 5s so a slow/dead postal API doesn't keep City locked
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (seq !== pinSeq) return; // a newer lookup superseded this one
    const data = await res.json();
    const rec = Array.isArray(data) ? data[0] : null;
    const po =
      rec && rec.Status === "Success" && rec.PostOffice && rec.PostOffice[0];
    if (!po) {
      setHint(
        "Couldn't find that pincode — please type your city & state.",
        "warn",
      );
      setLocLocked(false);
      return;
    }

    lastGoodPin = pin;
    if (cityInput && (cityAuto || !cityInput.value.trim())) {
      cityInput.value = po.District || "";
      cityAuto = true;
      if (cityInput.value.trim().length >= 2) clearErr("city"); // a filled city is no longer an error
    }
    if (stateInput && (stateAuto || !stateInput.value.trim())) {
      stateInput.value = po.State || "";
      stateAuto = true;
    }
    setHint(`📍 ${po.District}, ${po.State}`, "ok");
    setLocLocked(false);
  } catch {
    clearTimeout(timer);
    if (seq !== pinSeq) return; // superseded/aborted by a newer lookup
    setHint(
      "Couldn't reach the lookup — please type your city & state.",
      "warn",
    );
    setLocLocked(false);
  }
}

// Sticky "To pay" bar — show while filling the form (summary total scrolled out of
// view), hidden on the pay screen. Mobile only.
const stickyPay = document.getElementById("sticky-pay");
const totalObserved = document.getElementById("total");
if (stickyPay && totalObserved && "IntersectionObserver" in window) {
  new IntersectionObserver(
    ([entry]) => {
      const show =
        !entry.isIntersecting &&
        !paid &&
        !cartSection.classList.contains("hidden");
      stickyPay.classList.toggle("translate-y-full", !show);
    },
    { threshold: 0 },
  ).observe(totalObserved);
}

// ---- Init ----
// A short note above the cart: why the bag changed since the customer last looked.
function showCartNote(...lines: string[]) {
  const el = $("cart-note");
  el.replaceChildren(
    ...lines.map((l) => {
      const p = document.createElement("p");
      p.textContent = l;
      return p;
    }),
  );
  el.classList.toggle("hidden", lines.length === 0);
}

/** An old bag is checked against today's catalogue before it can be ordered (LLD-04 §7). */
function reconcileCart(): string[] {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const notes: string[] = [];
  const kept: CartItem[] = [];
  for (const it of getCart()) {
    const p = bySlug.get(it.slug);
    if (!p || p.status === "sold_out") {
      notes.push(`${it.name} is no longer available, so it was taken out of your cart.`);
      continue;
    }
    let { price, qty } = it;
    const now = payablePrice(p);
    if (price !== now) {
      notes.push(`${it.name} now costs ${money(now)} each (it was ${money(price)}).`);
      price = now;
    }
    qty = Math.min(MAX_QTY, Math.max(1, Math.floor(Number(qty)) || 1));
    const cap = stockOf[it.slug];
    if (cap && qty > cap) {
      notes.push(`Only ${cap} of ${it.name} left, so the quantity is now ${cap}.`);
      qty = cap;
    }
    // The name follows the catalogue too: a piece renamed since the customer added it is sent under today's name.
    kept.push({ ...it, name: p.name, price, qty });
  }
  // Save the tidied bag even when there is nothing to tell the customer (a part quantity, say).
  if (JSON.stringify(kept) !== JSON.stringify(getCart())) setCart(kept);
  return notes;
}

const notes = reconcileCart();
const last = loadLastOrder();
// An old bag that the check emptied shows the note, not the previous order's payment screen.
if (getCart().length === 0 && last && notes.length === 0) restoreOrder(last);
else {
  renderCart();
  showCartNote(...notes);
}
