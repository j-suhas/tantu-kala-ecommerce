/**
 * A custom request without the page around it: what may be typed (LLD-05 section 4a), the message that is sent, the
 * WhatsApp texts, and what this tab keeps until the server has answered.
 */
import { unhide } from '../../lib/api-guards';
import { checkField, type Checked } from '../../lib/form-checks';
import type { ApiActions } from '../../lib/types';
import { requestMessage, whatsappLink } from '../../lib/whatsapp';

export type Payload = ApiActions['request.create']['payload'];

/** In the order of the page. */
export const FIELDS = ['description', 'quantity', 'occasion', 'neededBy', 'budget', 'name', 'phone', 'email'] as const;
export type Field = (typeof FIELDS)[number];
export type Form = Partial<Record<Field, string>>;

/** What the server calls it. */
export const pathOf = (field: Field): string => (['name', 'phone', 'email'].includes(field) ? `contact.${field}` : field);

/** Fewest and most, as in contract.json. Characters, and pieces for `quantity`. */
export const LIMITS = { description: [1, 1000], quantity: [1, 10_000], occasion: [1, 60], budget: [1, 60], email: [6, 254] } as const;

/** The cleaning step of the contract. Nothing visible left gives an empty text. */
function clean(v: string, lines = false): string {
  const text = v.replace(/\t/g, ' ').replace(/\r\n?/g, '\n');
  const out = unhide(lines ? text : text.replace(/\n/g, ' ')).trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(out) ? out : '';
}

export const todayInIndia = (now: number): string => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** `value` is undefined when a field that may be empty is empty. */
export function check(field: Field, typed = '', today = todayInIndia(Date.now())): Checked {
  if (field === 'name' || field === 'phone') return checkField(field, typed);
  let v = clean(typed, field === 'description');
  const good: Checked = { ok: true, value: v || undefined };
  const bad = (message: string): Checked => ({ ok: false, message });
  if (!v) return field === 'description' ? bad('Tell us what you would like made.') : good;
  if (field === 'quantity') {
    v = v.replace(/[\u0966-\u096f]/g, (d) => String(d.charCodeAt(0) - 0x966)); // Hindi digits
    const n = /^\d{1,5}$/.test(v) ? Number(v) : 0;
    return n >= LIMITS.quantity[0] && n <= LIMITS.quantity[1]
      ? { ok: true, value: String(n) }
      : bad('Write a whole number, such as 2, or leave this empty.');
  }
  if (field === 'neededBy') {
    const real = /^\d{4}-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`);
    return real && !Number.isNaN(+real) && real.toISOString().slice(0, 10) === v && v >= today
      ? good
      : bad('Choose a day from today on, or leave this empty.');
  }
  const [min, max] = LIMITS[field];
  if (field === 'email')
    return v.length >= min && v.length <= max && /^[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(v)
      ? good
      : bad('Check the email address, or leave this empty.');
  return v.length > max ? bad(`Keep this to ${max} characters. It has ${v.length} now.`) : good;
}

/** The message, or what is wrong by the path of each field. */
export function buildRequest(form: Form, photoCount: number, today?: string): { ok: true; payload: Payload } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const v: Form = {};
  for (const field of FIELDS) {
    const checked = check(field, form[field], today);
    if (!checked.ok) errors[pathOf(field)] = checked.message;
    else if (checked.value !== undefined) v[field] = checked.value;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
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

export const count = (n: number): string => `${n} photo${n === 1 ? '' : 's'}`;
export const photoMessage = (requestId: string, n: number): string =>
  `Hello, my custom request ${requestId} is saved on your site, but I have no confirmation for ${count(n)} of it. I'll send ${n === 1 ? 'it' : 'them'} here.`;

export { whatsappLink };

/**
 * Why there is no saved request yet. `unknown`: no answer, or a fault on our side. Both can come after it was saved.
 * `limit`: too many for now. `refused`: sending it again cannot help. `known`: this key belongs to another message.
 */
const WHY = ['unknown', 'limit', 'refused', 'known'] as const;
export type Why = (typeof WHY)[number];

/** `sent`: false when nothing can have left the page, without a key or the address of the order script. */
export const whyNot = ({ code, field, retryable }: { code: string; retryable: boolean; field?: string }, sent: boolean): Why =>
  code === 'INVALID_FIELD' && field === 'key' ? 'known'
  : code === 'RATE_LIMITED' ? 'limit' // the server looks for a saved request first, so there is none
  : !retryable || !sent ? 'refused'
  : 'unknown';
export interface Message {
  key: string;
  payload: Payload;
  why: Why;
  /** When it was sent for the first time. */
  at: number;
}
export interface Saved {
  requestId: string;
  photos: number;
  received: number;
}
type Kept = { message: Message } | { saved: Saved };

/** Only this tab, and only until it is done. Photos are never in it. `slot` of lib/bag would bring the whole cart along. */
const TAB = 'tk_request_v1';

/** False when this browser did not take it: then a reload forgets the request. */
export function keep(what: Kept | null): boolean {
  try {
    sessionStorage.removeItem(TAB); // never an older request, also when the storage is full
    if (what) sessionStorage.setItem(TAB, JSON.stringify(what));
    return true;
  } catch {
    return false;
  }
}

function stored(): any {
  try {
    return JSON.parse(sessionStorage.getItem(TAB)!) ?? {};
  } catch {
    return {};
  }
}

const text = (v: unknown, needed = false) => typeof v === 'string' || (!needed && v === undefined);
const whole = (v: any, max: number) => Number.isInteger(v) && v >= 0 && v <= max;

const DAY = 86_400_000;

/** Storage can hold anything. What is wrong, or a message over a day old, is removed. The server checks the rest. */
export function kept(): Kept | null {
  const { message, saved } = stored();
  if (saved && /^RQ-\d{6}-[A-HJ-NP-Z2-9]{4}$/.test(saved.requestId) && whole(saved.photos, 5) && whole(saved.received, saved.photos)) return { saved };
  const p = message?.payload;
  const good =
    /^[\w-]{22}$/.test(message?.key) && WHY.includes(message.why) && whole(message.at, Date.now()) && Date.now() - message.at <= DAY &&
    text(p?.description, true) && text(p.occasion) && text(p.neededBy) && text(p.budget) &&
    (p.quantity === undefined || whole(p.quantity, LIMITS.quantity[1])) && whole(p.photoCount, 5) &&
    text(p.contact?.name, true) && text(p.contact.phone, true) && text(p.contact.email);
  if (good) return { message };
  keep(null);
  return null;
}
