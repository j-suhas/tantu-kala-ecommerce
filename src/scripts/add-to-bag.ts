/** "Add to cart", with the choices of the piece. */
import { addLine, slot } from '../lib/bag';
import { checkPersonalisation } from '../lib/form-checks';
import type { PersonalisationField } from '../lib/types';

/** A browser that blocks storage holds the cart only as long as this page is open. */
export const isKept = (): boolean => !!slot('localStorage', 'tk_cart_v2').get()?.length;

/** Adds the piece of this button. False when a choice is missing: the message is then next to it. */
export function addToBag(button: HTMLElement): boolean {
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
  if (!checked.ok) return false;
  addLine({ slug, qty: Number(button.dataset.qty) || 1, ...(checked.value && { personalisation: checked.value }) });
  return true;
}
