/**
 * What a custom and a bulk request have in common, without the page around them: what may be typed (LLD-05 section 4a),
 * why there is no saved request, and what this tab keeps until the server has answered.
 */
import type { ComponentChildren } from 'preact';
import { unhide } from '../../lib/api-guards';
import { checkField, type Checked } from '../../lib/form-checks';
import type { ApiActions } from '../../lib/types';
import { requestMessage, type RequestMessage } from '../../lib/whatsapp';
import type { App } from './sending';

export type Payload = ApiActions['request.create']['payload'];
export type Errors = Record<string, string>;
export type Built = { ok: true; payload: Payload } | { ok: false; errors: Errors };
/** What was typed, by field, and for a bulk request its pieces. */
export type AnyForm = Record<string, any>;

/** One field of the form: label, hint, input, message. `rows`: a text of several lines, with a counter near `max`. */
export type FieldOf = (field: string, opts?: { hint?: string; needed?: boolean; rows?: number; max?: number; attrs?: Record<string, unknown> }) => ComponentChildren;

/** Everything that differs between the two types. */
export interface Kind {
  type: Payload['type'];
  /** The place in `sessionStorage`. Each type has its own, so two requests in one tab never touch each other. */
  slot: string;
  blank: () => AnyForm;
  /** In the order of the page. */
  fields: (form: AnyForm) => readonly string[];
  /** What the server calls it. */
  path: (field: string) => string;
  labels: Record<string, string>;
  /** In the list of mistakes, where it differs from the label. */
  listed: (field: string, form: AnyForm) => string | undefined;
  check: (field: string, typed: string | undefined, form: AnyForm) => Checked;
  build: (form: AnyForm, photoCount: number) => Built;
  /** The form again, from a message. */
  formOf: (payload: Payload, bag?: string) => AnyForm;
  /** Is this a message of this type? Storage can hold anything. */
  holds: (payload: any) => boolean;
  /** What was sent, for the screen after a fault. */
  words: (payload: Payload) => ComponentChildren;
  /** For WhatsApp: before anything was sent, and after a try. */
  ask: (form: AnyForm, photoCount: number) => string;
  failed: (message: Message) => string;
  send: string;
  sent: string;
/** From the top of the form to the name. */
  Fields: (field: FieldOf, app: App) => ComponentChildren;
  /** After the contact fields. */
  Last?: (field: FieldOf, app: App) => ComponentChildren;
  /** One more line for the end screen. */
  note?: () => string;
}

/** Fewest and most, as in contract.json. Characters, and pieces for `quantity`. */
export const LIMITS = { description: [1, 1000], quantity: [1, 10_000], occasion: [1, 60], budget: [1, 60], email: [6, 254] } as const;
type Checkable = keyof typeof LIMITS | 'neededBy' | 'name' | 'phone';

/** The cleaning step of the contract. Nothing visible left gives an empty text. */
export function clean(v: string, lines = false): string {
  const text = v.replace(/\t/g, ' ').replace(/\r\n?/g, '\n');
  const out = unhide(lines ? text : text.replace(/\n/g, ' ')).trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(out) ? out : '';
}

/** Hindi digits as 0 to 9. */
export const latin = (v: string): string => v.replace(/[\u0966-\u096f]/g, (d) => String(d.charCodeAt(0) - 0x966));

export const todayInIndia = (now: number): string => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** `value` is undefined when a field that may be empty is empty. */
export function check(field: Checkable, typed = '', today = todayInIndia(Date.now())): Checked {
  if (field === 'name' || field === 'phone') return checkField(field, typed);
  let v = clean(typed, field === 'description');
  const good: Checked = { ok: true, value: v || undefined };
  const bad = (message: string): Checked => ({ ok: false, message });
  if (!v) return field === 'description' ? bad('Tell us what you would like made.') : good;
  if (field === 'quantity') {
    v = latin(v);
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

/** Every field checked: the clean values, or what is wrong by the path of each field. */
export function collect(fields: readonly string[], path: (field: string) => string, test: (field: string) => Checked): { errors: Errors; v: Record<string, string>; bad: boolean } {
  const errors: Errors = {};
  const v: Record<string, string> = {};
  for (const field of fields) {
    const checked = test(field);
    if (!checked.ok) errors[path(field)] = checked.message;
    else if (checked.value !== undefined) v[field] = checked.value;
  }
  return { errors, v, bad: Object.keys(errors).length > 0 };
}

/** `requestMessage` begins with a try that got no answer. Here nothing was sent yet. */
export const afterHello = (hello: string, m: RequestMessage): string => [hello, ...requestMessage(m).split('\n\n').slice(1)].join('\n\n').trim();

export const count = (n: number): string => `${n} photo${n === 1 ? '' : 's'}`;
export const photoMessage = (requestId: string, n: number, type = 'custom'): string =>
  `Hello, my ${type} request ${requestId} is saved on your site, but I have no confirmation for ${count(n)} of it. I'll send ${n === 1 ? 'it' : 'them'} here.`;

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
  /** The bag that a bulk form was filled from. It is not sent. */
  bag?: string;
}
export interface Saved {
  requestId: string;
  photos: number;
  received: number;
}
export type Kept = { message: Message } | { saved: Saved };

/**
 * Only this tab, and only until it is done. Photos are never in it. `slot` of lib/bag would bring the whole cart along.
 * False when this browser did not take it: then a reload forgets the request.
 */
export function keepIn(slot: string, what: Kept | null): boolean {
  try {
    sessionStorage.removeItem(slot); // never an older request, also when the storage is full
    if (what) sessionStorage.setItem(slot, JSON.stringify(what));
    return true;
  } catch {
    return false;
  }
}

function stored(slot: string): any {
  try {
    return JSON.parse(sessionStorage.getItem(slot)!) ?? {};
  } catch {
    return {};
  }
}

export const text = (v: unknown, needed = false) => typeof v === 'string' || (!needed && v === undefined);
export const whole = (v: any, max: number) => Number.isInteger(v) && v >= 0 && v <= max;

const DAY = 86_400_000;

/** Storage can hold anything. What is wrong, or a message over a day old, is removed. The server checks the rest. */
export function keptIn({ slot, holds }: Pick<Kind, 'slot' | 'holds'>): Kept | null {
  const { message, saved } = stored(slot);
  if (saved && /^RQ-\d{6}-[A-HJ-NP-Z2-9]{4}$/.test(saved.requestId) && whole(saved.photos, 5) && whole(saved.received, saved.photos)) return { saved };
  const p = message?.payload;
  const good =
    /^[\w-]{22}$/.test(message?.key) && WHY.includes(message.why) && whole(message.at, Date.now()) && Date.now() - message.at <= DAY &&
    p && holds(p) && text(p.neededBy) && text(p.budget) && text(message.bag) &&
    (p.quantity === undefined || whole(p.quantity, LIMITS.quantity[1])) && whole(p.photoCount, 5) &&
    text(p.contact?.name, true) && text(p.contact.phone, true) && text(p.contact.email);
  if (good) return { message };
  keepIn(slot, null);
  return null;
}
