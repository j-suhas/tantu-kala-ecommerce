/**
 * A bulk request (REQ-3): the pieces from the bag, what may be typed, the message that is sent and the WhatsApp texts.
 * The bag itself is only read, and no price is in here: the owner prices the whole order by hand (CHK-10).
 */
import { SITE } from '../../config/site.mjs';
import { getBag } from '../../lib/bag';
import { checkField, type Checked } from '../../lib/form-checks';
import type { CartLine } from '../../lib/types';
import { requestMessage, type RequestMessage } from '../../lib/whatsapp';
import { LIMITS, afterHello, check as checkShared, clean, collect, latin, text, whole, type AnyForm, type Built, type Message, type Payload } from './rules';

export interface Piece {
  name: string;
  image: string;
  /** Sold out. It can still be asked for. */
  out?: boolean;
  /** The label of each choice, by its id. */
  asks?: Record<string, string>;
}
/** The pieces of the shop, by slug. */
export type Pieces = Record<string, Piece>;
/** Without the names that every object has: storage can hold a piece called "constructor". */
export const piecesOf = (from: Pieces): Pieces => Object.assign(Object.create(null), from);

/** Its quantity stands in the form as `line-<id>`, as it was typed. */
export interface Line {
  id: number;
  slug: string;
  choices?: Record<string, string>;
}

const MAX_LINES = 50;
const MAX_QTY = 1000;
const COMPANY = 100;
const TEXT = LIMITS.description[1];

/** With the old cart on, `getBag` would move that cart into the new bag and empty it. So nobody asks. */
export const bagNow = (): CartLine[] => (SITE.ordering === 'old' ? [] : getBag());

/** Only what the message can hold (contract.json). The page shows the same. */
function choicesOf(all: Record<string, string> = {}): Pick<Line, 'choices'> {
  const fit = Object.entries(all).map(([id, v]) => [id, clean(v)]).filter(([id, v]) => id.length <= 40 && v && v.length <= 60);
  return fit.length ? { choices: Object.fromEntries(fit.slice(0, 5)) } : {};
}

/** The form with these pieces. `more`: the kinds that did not fit. `bag`: what it was made from, to notice a change. */
export function fill(cart: CartLine[], pieces: Pieces): AnyForm {
  const lines: Line[] = [];
  const more: Line[] = [];
  const form: AnyForm = { lines, more, bag: JSON.stringify(cart) };
  let room = MAX_LINES;
  cart.forEach(({ slug, qty, personalisation }, id) => {
    const line: Line = { id, slug, ...choicesOf(personalisation) };
    if (pieces[slug] && --room < 0) return void more.push(line);
    lines.push(line);
    form[`line-${id}`] = String(qty);
  });
  return form;
}

/** What the page says about `more`: the names of up to three, while that is short. */
export function leftOut(more: Line[], pieces: Pieces): string {
  const one = more.length === 1;
  const names = more.map(({ slug, choices }) => nameOf(slug, pieces) + (choices ? ` (${chosen(pieces, slug, choices).join(', ')})` : '')).join('; ');
  const what = more.length <= 3 && names.length <= 160 ? `Not in it: ${names}.` : `${more.length} more from your bag ${one ? 'is' : 'are'} not in it.`;
  return `${what} Tell us about ${one ? 'it' : 'them'}`;
}

/** The lines that go into the request: a piece that left the shop cannot. */
export const asked = (form: AnyForm, pieces: Pieces): Line[] => (form.lines ?? []).filter((l: Line) => pieces[l.slug]);

export const fields = (pieces: Pieces, form: AnyForm): string[] => {
  const lines = asked(form, pieces);
  return [...(lines.length ? lines.map((l) => `line-${l.id}`) : ['pieces']), 'quantity', 'company', 'budget', 'neededBy', 'description', 'name', 'phone', 'email', 'address', 'pincode'];
};

/** Where "One less" and "One more" count from: the number that `check` reads. Too many goes back to 1,000. */
export function countOf(typed: string): number {
  const v = latin(clean(typed));
  return /^\d+$/.test(v) ? Math.min(MAX_QTY + 1, Number(v)) : 0;
}

export const pathOf = (field: string): string =>
  ['name', 'phone', 'email', 'company'].includes(field) ? `contact.${field}` : ['address', 'pincode'].includes(field) ? `delivery.${field}` : field;

const no = (message: string): Checked => ({ ok: false, message });
const upTo = (max: number, v: string): Checked => (v.length > max ? no(`Keep this to ${max} characters. It has ${v.length} now.`) : { ok: true, value: v || undefined });
/** Two texts of the page are one in the message. */
const both = (form: AnyForm, lines: Line[]) => [lines.length ? '' : clean(form.pieces ?? '', true), clean(form.description ?? '', true)].filter(Boolean).join('\n\n');

export function check(pieces: Pieces, field: string, typed = '', form: AnyForm = {}, today?: string): Checked {
  const v = clean(typed, true);
  if (field.startsWith('line-')) {
    const n = checkShared('quantity', typed);
    if (!n.ok || !n.value) return no('Write a whole number from 1 to 1,000, or remove this piece.');
    return Number(n.value) > MAX_QTY ? no('Write up to 1,000 of one piece. If you need more, change "Pieces in all".') : n;
  }
  switch (field) {
    case 'quantity': {
      const n = checkShared('quantity', typed);
      // Left empty next to pieces, the script writes their sum.
      return n.ok && (n.value || asked(form, pieces).length) ? n : no('Enter a whole number from 1 to 10,000.');
    }
    case 'pieces':
      return v ? upTo(TEXT, v) : no('Tell us which pieces you would like.');
    case 'description': {
      const all = both({ ...form, description: typed }, asked(form, pieces));
      if (all === v || all.length <= TEXT) return upTo(TEXT, v);
      return no(`Keep this and "Which pieces?" to ${TEXT} characters together. They have ${all.length} now.`);
    }
    case 'company':
      return upTo(COMPANY, clean(typed));
    case 'address':
    case 'pincode':
      return clean(form.address ?? '', true) || clean(form.pincode ?? '') ? checkField(field, typed) : { ok: true, value: undefined };
    default:
      return checkShared(field as 'budget', typed, today);
  }
}

/** The message, or what is wrong by the path of each field. */
export function build(pieces: Pieces, form: AnyForm, photoCount: number, today?: string): Built {
  const { errors, v, bad } = collect(fields(pieces, form), pathOf, (field) => check(pieces, field, form[field], form, today));
  if (bad) return { ok: false, errors };
  const lines = asked(form, pieces);
  const description = both(form, lines);
  const { quantity, budget, neededBy, name, phone, email, company, address, pincode } = v;
  return {
    ok: true,
    payload: {
      type: 'bulk',
      ...(description && { description }),
      ...(quantity && { quantity: Number(quantity) }),
      ...(budget && { budget }),
      ...(neededBy && { neededBy }),
      contact: { name, phone, ...(email && { email }), ...(company && { company }) },
      ...(lines.length && { cart: lines.map(({ id, slug, choices }) => ({ slug, qty: Number(v[`line-${id}`]), ...(choices && { personalisation: choices }) })) }),
      ...(address && { delivery: { address, pincode } }),
      photoCount,
    },
  };
}

/** What "Pieces in all" shows until the customer types in it. */
export const sum = (form: AnyForm, pieces: Pieces): number =>
  asked(form, pieces).reduce((n, { id }) => {
    const checked = check(pieces, `line-${id}`, form[`line-${id}`]);
    return n + (checked.ok ? Number(checked.value) : 0);
  }, 0);

const isCart = (cart: any): cart is CartLine[] =>
  Array.isArray(cart) && cart.every((l) => typeof l?.slug === 'string' && l.qty > 0 && whole(l.qty, MAX_QTY) && Object.values(l.personalisation ?? {}).every((v) => typeof v === 'string'));

/** The bag as text again. What nobody can read counts as the bag of now. */
function bagOf(kept?: string): CartLine[] {
  try {
    const cart = JSON.parse(kept!);
    if (isCart(cart)) return cart;
  } catch {}
  return bagNow();
}

/**
 * The form again, from a message. The two texts come back as one, because the message has only one. `kept` is the bag
 * it was made from: with it the page still says what did not fit, and that the bag has changed.
 */
export function formOf({ description, quantity, budget, neededBy, contact, delivery, cart }: Payload, pieces: Pieces, kept?: string): AnyForm {
  const form = fill(cart ?? [], pieces);
  form[asked(form, pieces).length ? 'description' : 'pieces'] = description;
  const { more, bag } = fill(bagOf(kept), pieces);
  return { ...form, more, bag, budget, neededBy, ...contact, ...delivery, quantity: quantity?.toString() };
}

export const holds = (p: any): boolean =>
  p.type === 'bulk' && text(p.description) && text(p.contact?.company) &&
  (p.cart === undefined ? !!p.description : isCart(p.cart) && p.cart.length > 0 && p.cart.length <= MAX_LINES) &&
  (p.delivery === undefined || (text(p.delivery?.address, true) && text(p.delivery.pincode, true)));

const nameOf = (slug: string, pieces: Pieces) => pieces[slug]?.name ?? slug;
/** "Thread colour: red", for the page and for WhatsApp. */
export const chosen = (pieces: Pieces, slug: string, choices: Record<string, string> = {}): string[] =>
  Object.entries(choices).map(([id, v]) => `${pieces[slug]?.asks?.[id] ?? id}: ${v}`);

/** What was sent, in one text. */
export function words({ cart, description = '' }: Payload, pieces: Pieces): string {
  const list = cart?.map((l) => `${l.qty} x ${nameOf(l.slug, pieces)}`).join(', ');
  return list ? `${list}. ${description}`.trim() : description;
}

/** The address stays out of it, as phone and email do. */
const message = (cart: CartLine[], { name, company, ...rest }: Omit<RequestMessage, 'type' | 'items'> & { company?: string }, pieces: Pieces): RequestMessage => ({
  type: 'bulk', ...rest,
  name: [name, company].filter(Boolean).join(', '),
  items: cart.map(({ slug, qty, personalisation }) => ({ name: nameOf(slug, pieces), qty, choices: chosen(pieces, slug, personalisation).join(', ') })),
});

/** Nothing was sent yet. As typed, also "about 10": the type wants a number, but it is only written down. */
export function askFor(form: AnyForm, photoCount: number, pieces: Pieces): string {
  const v = (field: string) => clean(form[field] ?? '');
  const typed = (field: string) => v(field).slice(0, 60) as unknown as number;
  const lines = asked(form, pieces);
  return afterHello('Hello, I would like a quote for a bulk order.', message(
    lines.map(({ id, slug, choices }) => ({ slug, qty: typed(`line-${id}`), personalisation: choices })),
    { description: both(form, lines), quantity: typed('quantity') || sum(form, pieces) || undefined, budget: v('budget'), neededBy: v('neededBy'), name: v('name'), company: v('company'), photoCount, key: null },
    pieces,
  ));
}

/** A message that got no answer, or a refusal. */
export const failedMessage = ({ key, payload: { cart = [], contact, description, quantity, budget, neededBy, photoCount } }: Message, pieces: Pieces): string =>
  requestMessage(message(cart, { description, quantity: quantity ?? cart.reduce((n, l) => n + l.qty, 0), budget, neededBy, name: contact.name, company: contact.company, photoCount, key }, pieces));
