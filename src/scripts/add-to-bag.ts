/** "Add to cart", with the choices of the piece. */
import { MAX_QTY, addLine, countPieces, getBag, lineKey, removeLine, setLineQty, slot } from '../lib/bag';
import { checkPersonalisation } from '../lib/form-checks';
import type { PersonalisationField } from '../lib/types';

/**
 * Adds the piece of this button. "choice": one is missing, and the message is next to it. "again": the very same press
 * while the button still says "Added" (a double press, or Enter held down). "lost": storage is blocked or full, so the
 * piece would be gone on the next page; the cart is then as it was before. Anything else is a message to show: there are
 * not that many, and nothing was added.
 */
export function addToBag(button: HTMLElement): 'added' | 'choice' | 'again' | 'lost' | (string & {}) {
  const slug = button.dataset.slug!;
  const box = document.querySelector<HTMLElement>(`[data-choices-of="${slug}"]`);
  const fields: PersonalisationField[] = box ? JSON.parse(box.dataset.fields!) : [];
  const input = (id: string) => box!.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${id}"]`)!;
  const checked = checkPersonalisation(fields, Object.fromEntries(fields.map(({ id }) => [id, input(id).value])));
  const errors = checked.ok ? {} : checked.errors;
  for (const { id } of fields) {
    const said = document.getElementById(`choice-${id}-err`)!;
    said.textContent = errors[id] ?? '';
    said.hidden = !errors[id];
    if (errors[id]) input(id).setAttribute('aria-invalid', 'true');
    else input(id).removeAttribute('aria-invalid');
  }
  const first = fields.find(({ id }) => errors[id]);
  if (first) input(first.id).focus();
  if (!checked.ok) return 'choice';
  const line = { slug, qty: Number(button.dataset.qty) || 1, ...(checked.value && { personalisation: checked.value }) };
  const key = lineKey(line);
  const qtyIn = (lines: any) => (Array.isArray(lines) ? lines.find((l) => l?.slug === slug && lineKey(l) === key)?.qty : undefined);
  const request = `${line.qty} ${key}`;
  if (button.dataset.added && button.dataset.request === request) return 'again';
  const before = qtyIn(getBag());
  // The stock is for all choices of the piece together, the limit of the cart for one line.
  const stock = Number(button.dataset.stock) || Infinity;
  const [most, have] = stock < MAX_QTY ? [stock, countPieces(getBag().filter((l) => l.slug === slug))] : [MAX_QTY, before ?? 0];
  if (have + line.qty > most) {
    const all = most === 1 ? 'It is' : 'They are all';
    const limit = stock < MAX_QTY ? `Only ${most} of these.` : `At most ${most} of one piece.`;
    return have === 0 ? limit : `${limit} ${have >= most ? all : have === 1 ? '1 is' : `${have} are`} in your cart.`;
  }
  addLine(line);
  // Not what this page holds, but what the next one will read.
  if (qtyIn(slot('localStorage', 'tk_cart_v2').get()) === qtyIn(getBag())) {
    button.dataset.request = request;
    return 'added';
  }
  if (before) setLineQty(key, before);
  else removeLine(key);
  return 'lost';
}
