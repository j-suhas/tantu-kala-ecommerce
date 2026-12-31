/**
 * The one place for what a customer may type (LLD-05 §4a). Each check gives the clean value, or a message
 * that says what to write. form-checks.test.ts compares the rules with tests/contracts/contract.json.
 */
import { unhide } from './api-guards.ts';
import type { PersonalisationField } from './types.ts';

/** `value` is undefined when a field that may be empty is empty: leave it out. */
export type Checked = { ok: true; value: string | undefined } | { ok: false; message: string };

/**
 * Fewest and most characters after cleaning. For a counter next to a field; `maxlength` suits the long
 * texts only, because it would cut a pasted phone number short.
 */
export const LIMITS = {
  name: [2, 50],
  phone: [10, 10],
  address: [10, 300],
  pincode: [6, 6],
  city: [1, 60],
  state: [1, 60],
  note: [1, 500],
  giftMessage: [1, 500],
  offerCode: [4, 16],
} as const;
export type FormField = keyof typeof LIMITS;

const ENGRAVED = 60;
/** The most for an engraved text of a piece that does not say its own length. */
const ENGRAVED_DEFAULT = 20;

const good = (value: string | undefined): Checked => ({ ok: true, value });
const bad = (message: string): Checked => ({ ok: false, message });

/** The cleaning step of the contract. Nothing visible left gives an empty text. */
function clean(v: unknown, lines = false): string {
  if (typeof v !== 'string') return '';
  const text = v.replace(/\t/g, ' ').replace(/\r\n?/g, '\n');
  const out = unhide(lines ? text : text.replace(/\n/g, ' ')).trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(out) ? out : '';
}

const tooLong = (what: string, v: string, max: number) =>
  bad(`Please keep ${what} to ${max} characters. It has ${v.length} now.`);

function checkName(typed: string): Checked {
  // A pasted name can have spaces that only look like normal ones.
  const v = typed.replace(/\s/g, ' ');
  if (!v) return bad('Please enter your name.');
  if (v.length < LIMITS.name[0]) return bad('Please enter your name with at least 2 letters.');
  if (v.length > LIMITS.name[1]) return tooLong('the name', v, LIMITS.name[1]);
  return /^\p{L}[\p{L}\p{M}\u200C\u200D .'\u2019-]*$/u.test(v)
    ? good(v)
    : bad('Please write the name in letters, without numbers or commas. Spaces, dots and hyphens are fine.');
}

/** Takes away what LLD-05 §4a rule 4 names and nothing else: a digit is never changed or guessed. */
function checkPhone(raw: string): Checked {
  const v = raw.replace(/[\s-]/g, '');
  const digits = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(v)?.[1];
  if (digits) return good(digits);
  if (!v) return bad('Please enter your 10-digit mobile number.');
  return /^\+?\d+$/.test(v) && !v.startsWith('00')
    ? bad('Please enter a 10-digit Indian mobile number. It starts with 6, 7, 8 or 9.')
    : bad('Please write only the 10 digits of your mobile number, using 0 to 9.');
}

function checkAddress(v: string): Checked {
  const [min, max] = LIMITS.address;
  if (!v) return bad('Please enter your address.');
  if (v.length < min) return bad('Please write the full address, with house number, street and area.');
  return v.length > max ? tooLong('the address', v, max) : good(v);
}

function checkPincode(raw: string): Checked {
  const v = raw.replace(/\s/g, '');
  return /^[1-9]\d{5}$/.test(v) ? good(v) : bad('Please enter a 6-digit pincode, using 0 to 9.');
}

function checkCode(v: string): Checked {
  if (!v) return good(undefined);
  return /^[A-Za-z\d]{4,16}$/.test(v)
    ? good(v)
    : bad('Please check the code. It has 4 to 16 letters and numbers, without spaces.');
}

/** For a field that may stay empty. */
const optional = (what: string, v: string, max: number) =>
  v.length > max ? tooLong(what, v, max) : good(v || undefined);

/** `max`: a lower limit from the shop settings, such as `SETTINGS.giftMessage.maxLength`. */
export function checkField(field: FormField, value: string | undefined, max = Infinity): Checked {
  const line = clean(value);
  switch (field) {
    case 'name':
      return checkName(line);
    case 'phone':
      return checkPhone(line);
    case 'address':
      return checkAddress(clean(value, true));
    case 'pincode':
      return checkPincode(line);
    case 'offerCode':
      return checkCode(line);
    case 'note':
    case 'giftMessage':
      return optional(
        field === 'note' ? 'the note' : 'the gift message',
        clean(value, true),
        Math.min(max, LIMITS[field][1]),
      );
    default:
      return optional(`the ${field}`, line, LIMITS[field][1]);
  }
}

export type CheckedChoices =
  | { ok: true; value: Record<string, string> | undefined }
  /** A message for each field `id`. The name '' is about the whole piece. */
  | { ok: false; errors: Record<string, string> };

/** The choices as they are sent. */
export const cleanChoices = (values: Record<string, string> = {}): Record<string, string> =>
  Object.fromEntries(Object.entries(values).map(([id, v]) => [id, clean(v)]));

/** What was chosen for one piece, against the `personalisation` list of the product. Every field is needed. */
export function checkPersonalisation(
  fields: PersonalisationField[] = [],
  values: Record<string, string> = {},
): CheckedChoices {
  const typed = new Map(Object.entries(cleanChoices(values)));
  const value: [string, string][] = [];
  const errors: [string, string][] = [];
  for (const { id, label, type, options, maxLength } of fields) {
    const v = typed.get(id);
    typed.delete(id);
    const max = Math.min(ENGRAVED, Number.isInteger(maxLength) && maxLength! > 0 ? maxLength! : ENGRAVED_DEFAULT);
    if (type === 'choice') {
      // Options are cleaned too, as the order script does.
      if (!v || !options?.some((o) => clean(o) === v)) errors.push([id, `Please choose an option for "${label}".`]);
    } else if (!v) errors.push([id, `Please fill in "${label}".`]);
    else if (v.length > max)
      errors.push([id, `Please keep "${label}" to ${max} characters. It has ${v.length} now.`]);
    value.push([id, v ?? '']);
  }
  // Never drop what somebody chose: the piece they get would not be the one they asked for.
  if (typed.size)
    errors.push(['', 'The choices for this piece have changed. Please remove it and add it again.']);
  if (errors.length) return { ok: false, errors: Object.fromEntries(errors) };
  return { ok: true, value: value.length ? Object.fromEntries(value) : undefined };
}
