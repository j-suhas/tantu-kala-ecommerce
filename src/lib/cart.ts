/**
 * Client-side cart. Lives in localStorage; no backend, no accounts.
 * Every mutation dispatches `cart:changed` on window so UI can re-render.
 */
export interface CartItem {
  slug: string;
  name: string;
  price: number;
  qty: number;
}

/**
 * Why this mutation happened, carried on the event itself (not a side-channel
 * flag in a listener) so any current or future listener can decide how much
 * work it needs to do — e.g. a qty tweak only needs totals recomputed, not a
 * full list rebuild that would blow away focus on the field being edited.
 */
/** "sync": another tab changed the bag. "tidy": this page brought an old bag up to date. */
export type CartChangeCause = "add" | "remove" | "qty" | "clear" | "sync" | "tidy";

/** The most of one item a bag may hold. The order script flags anything above it. */
export const MAX_QTY = 1000;

export interface CartChangeDetail {
  items: CartItem[];
  cause: CartChangeCause;
}

const KEY = "tk_cart_v1";
const EVENT = "cart:changed";

function read(): CartItem[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    // storage is the customer's own and can hold anything: keep only whole lines
    // (a line without a name or price would stop the cart page from drawing).
    return Array.isArray(v)
      ? (v.filter(
          (i) =>
            i && typeof i === "object" && typeof i.slug === "string" &&
            typeof i.name === "string" && typeof i.price === "number" && Number.isFinite(i.price) &&
            typeof i.qty === "number" && Number.isFinite(i.qty),
        ) as CartItem[])
      : [];
  } catch {
    return [];
  }
}

function write(items: CartItem[], cause: CartChangeCause): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Storage can throw in private mode / when full — don't let add-to-cart break.
    // The event below still fires so the current page reflects the change in-memory.
  }
  window.dispatchEvent(
    new CustomEvent<CartChangeDetail>(EVENT, { detail: { items, cause } }),
  );
}

export function getCart(): CartItem[] {
  return read();
}

/** Quantities are whole pieces, at least 1. */
const wholePieces = (n: number): number => Math.min(MAX_QTY, Math.max(1, Math.floor(Number(n)) || 1));

export function addItem(item: Omit<CartItem, "qty">, qty = 1): void {
  qty = wholePieces(qty);
  const items = read();
  const found = items.find((i) => i.slug === item.slug);
  if (found) found.qty += qty;
  else items.push({ ...item, qty });
  write(items, "add");
}

export function setQty(slug: string, qty: number): void {
  let items = read();
  const whole = Math.floor(Number(qty));
  if (!(whole >= 1)) items = items.filter((i) => i.slug !== slug);
  else items = items.map((i) => (i.slug === slug ? { ...i, qty: Math.min(whole, MAX_QTY) } : i));
  write(items, "qty");
}

export function removeItem(slug: string): void {
  write(
    read().filter((i) => i.slug !== slug),
    "remove",
  );
}

export function clearCart(): void {
  write([], "clear");
}

/** Replace the whole bag (used when an old bag is brought up to date). */
export function setCart(items: CartItem[]): void {
  write(items, "tidy");
}

// The bag lives in localStorage, so another tab can change it. Tell this tab's listeners.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === null)
      window.dispatchEvent(
        new CustomEvent<CartChangeDetail>(EVENT, { detail: { items: read(), cause: "sync" } }),
      );
  });
}

/** The header badge: whole pieces per line, the same rule the cart page applies (a stored 0, -2 or 2.7 counts as 1, 1 or 2). */
export function itemCount(items: CartItem[] = read()): number {
  return items.reduce((n, i) => n + wholePieces(i.qty), 0);
}

export function subtotal(items: CartItem[] = read()): number {
  return items.reduce((s, i) => s + i.price * i.qty, 0);
}

export const CART_EVENT = EVENT;
