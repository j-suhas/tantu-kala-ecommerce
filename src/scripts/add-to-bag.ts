/** "Add to cart", with the choices of the piece. */
import { addLine, getBag, lineKey, removeLine, setLineQty, slot } from '../lib/bag';
import { checkPersonalisation } from '../lib/form-checks';
import type { PersonalisationField } from '../lib/types';

/**
 * Adds the piece of this button. "choice": one is missing, and the message is next to it. "lost": storage is blocked or
 * full, so the piece would be gone on the next page. The cart is then as it was before.
 */
export function addToBag(button: HTMLElement): 'added' | 'choice' | 'lost' {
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
  const before = qtyIn(getBag());
  addLine(line);
  // Not what this page holds, but what the next one will read.
  if (qtyIn(slot('localStorage', 'tk_cart_v2').get()) === qtyIn(getBag())) return 'added';
  if (before) setLineQty(key, before);
  else removeLine(key);
  return 'lost';
}
