/** A custom request: its fields, the message that is sent, and the WhatsApp texts. */
import { requestMessage, whatsappLink } from '../../lib/whatsapp';
import { check, clean, collect, keepIn, keptIn, text, type Built, type Kept, type Message, type Payload } from './rules';

export { LIMITS, check, photoMessage, todayInIndia, whyNot } from './rules';

/** In the order of the page. */
export const FIELDS = ['description', 'quantity', 'occasion', 'neededBy', 'budget', 'name', 'phone', 'email'] as const;
export type Field = (typeof FIELDS)[number];
export type Form = Partial<Record<Field, string>>;

/** What the server calls it. */
export const pathOf = (field: Field): string => (['name', 'phone', 'email'].includes(field) ? `contact.${field}` : field);

/** The message, or what is wrong by the path of each field. */
export function buildRequest(form: Form, photoCount: number, today?: string): Built {
  const { errors, v, bad } = collect(FIELDS, pathOf as (field: string) => string, (field) => check(field as Field, form[field as Field], today));
  if (bad) return { ok: false, errors };
  const { quantity, name, phone, email, description, ...rest } = v;
  return {
    ok: true,
    payload: {
      type: 'custom',
      description,
      ...(quantity && { quantity: Number(quantity) }),
      ...rest,
      contact: { name: name!, phone: phone!, ...(email && { email }) },
      photoCount,
    },
  };
}

/** The form again, from a message. */
export const formOf = ({ type, photoCount, quantity, contact, ...rest }: Payload): Form => ({ ...rest, ...contact, quantity: quantity?.toString() }) as Form;

/** Nothing was sent yet, so not with the first line that `requestMessage` has. Phone and email stay out. */
export function formMessage(form: Form, photoCount: number): string {
  const v = (field: Field) => clean(form[field] ?? '', field === 'description');
  // As typed, also "about 10": the type wants a number, but it is only written down.
  const quantity = v('quantity').slice(0, 60) as unknown as number;
  const rest = requestMessage({
    type: 'custom', description: v('description'), quantity, occasion: v('occasion'), neededBy: v('neededBy'), budget: v('budget'), name: v('name'), photoCount, key: null,
  });
  return ['Hello, I would like to ask for a custom piece.', ...rest.split('\n\n').slice(1)].join('\n\n').trim();
}

/** A message that got no answer, or a refusal. */
export const failedMessage = ({ key, payload: { contact, ...rest } }: Message): string =>
  requestMessage({ ...rest, items: undefined, name: contact.name, key });

export { whatsappLink };

/** The place of a custom request in this tab. */
export const TAB = 'tk_request_v1';
export const holds = (p: any): boolean => text(p.description, true) && text(p.occasion);
export const keep = (what: Kept | null): boolean => keepIn(TAB, what);
export const kept = (): Kept | null => keptIn({ slot: TAB, holds });
