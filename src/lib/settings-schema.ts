/**
 * The one check of the shop's settings (LLD-07 §4), for src/config/settings.mjs and for what the build reads
 * from the Google Sheet. Pure. It only says yes or no: a wrong value is never repaired, because these
 * numbers decide what customers pay.
 *
 * Every message names the setting, says what is wrong and gives an example. A text value is never repeated
 * in a message: it could be a phone number or a UPI ID, and messages end up in build logs.
 * Test cases, shared with the Google side: tests/fixtures/settings-cases.json.
 */
import { unhide } from './api-guards.ts';
import type { SiteSettings } from './types.ts';

export type SettingsCheck = { ok: true; settings: SiteSettings } | { ok: false; problems: string[] };

const MAX_MONEY = 9999999;
const MAX_PERCENT = 50;
const MAX_LABEL = 80;
const MAX_OFFERS = 20;
const MAX_CODES = 50;

/** Name, lowest, highest, example. */
type Whole = readonly [name: string, min: number, max: number, example: number];
const GROUPS: Record<string, Whole[]> = {
  shipping: [
    ['standard', 0, 500, 89],
    ['freeAbove', 0, 10000, 599],
  ],
  giftWrap: [['fee', 0, 500, 30]],
  giftMessage: [['maxLength', 1, 500, 500]],
  cart: [
    ['bulkPitchQty', 1, 1000, 10],
    // Not above 1,000: that is the most pieces one order line can hold.
    ['quoteAboveQty', 1, 1000, 25],
  ],
};
const AUTO_EXAMPLE = '{ minGoods: 500, percentOff: 10, label: "10% off from ₹500" }';
const CODE_EXAMPLE = '{ code: "EXAMPLE10", percentOff: 10 }';

type Group = Record<string, unknown>;
const isGroup = (v: unknown): v is Group => typeof v === 'object' && v !== null && !Array.isArray(v);
const isMissing = (v: unknown) => v === undefined || v === null;
const own = (group: Group, name: string): unknown => (Object.hasOwn(group, name) ? group[name] : undefined);

/** A joiner (U+200C, U+200D) belongs after a Marathi letter or an emoji. Anywhere else nobody can see it. */
const STRAY_JOINER = /(?<!(?!\p{Script=Latin})[\p{L}\p{M}\p{Extended_Pictographic}\p{Emoji_Modifier}])[\u200C\u200D]/u;

/** A day that exists, written year-month-day. */
export const isDay = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return false;
  const day = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === v;
};

export function checkSettings(given: unknown): SettingsCheck {
  const problems: string[] = [];
  const bad = (at: string, text: string) => void problems.push(`${at}: ${text}`);

  function refuseUnknown(group: Group, at: string, known: string[]) {
    for (const name of Object.keys(group)) {
      if (known.includes(name)) continue;
      // A name with other signs in it is not shown: it could be a value in the wrong place.
      const shown = /^[A-Za-z_][A-Za-z_.]{0,39}$/.test(name) ? name : 'a name with unusual signs';
      if (/^upi|vpa|payee/i.test(name)) {
        bad(shown, 'the UPI ID and the payee name are never set here. Remove this. Where the money goes changes only in src/config/site.mjs, with a review.');
      } else {
        const place = at && !at.includes(', ') ? `${at}.${shown}` : at ? `${at}, ${shown}` : shown;
        bad(place, `is not a setting. Remove it, or check the spelling. Allowed here: ${known.join(', ')}.`);
      }
    }
  }

  function whole(group: Group, at: string, [name, min, max, example]: Whole, sep = '.'): number | null {
    const value = own(group, name);
    const place = `${at}${sep}${name}`;
    if (isMissing(value)) bad(place, `is missing. Write a whole number from ${min} to ${max}, such as ${example}.`);
    else if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) {
      const now = typeof value === 'number' ? ` It is ${value} now.` : '';
      bad(place, `must be a whole number from ${min} to ${max}, without quotes, a ₹ or a % sign, such as ${example}.${now}`);
    } else return value as number;
    return null;
  }

  /** The entries of a list that are groups, each with its place in words. */
  function entries(offers: Group, name: string, max: number, example: string): [Group, string][] {
    const at = `offers.${name}`;
    const list = own(offers, name);
    if (!Array.isArray(list)) {
      bad(at, `must be a list. Write [] for none, or [${example}].`);
      return [];
    }
    if (list.length > max) {
      bad(at, `has ${list.length} entries. Keep at most ${max}.`);
      return [];
    }
    const found: [Group, string][] = [];
    // Array.from, not forEach on the list: forEach skips the hole that a doubled comma leaves.
    Array.from(list as unknown[]).forEach((entry, i) => {
      const place = `${at}, number ${i + 1}`;
      if (isGroup(entry)) found.push([entry, place]);
      else bad(place, `must be a group of values, such as ${example}.`);
    });
    return found;
  }

  function checkLabel(entry: Group, at: string) {
    const label = own(entry, 'label');
    const place = `${at}, label`;
    const example = 'Write the line the customer reads, such as "10% off from ₹500".';
    if (isMissing(label) || (typeof label === 'string' && !label.trim())) bad(place, `is missing. ${example}`);
    else if (typeof label !== 'string') bad(place, `must be text in quotes. ${example}`);
    else if (/[\r\n]/.test(label)) bad(place, `must be one line, without a line break. ${example}`);
    else if (/[<>]/.test(label)) bad(place, `must be plain words, without < or >. ${example}`);
    else if (/[\uFFFD\p{Cs}]/u.test(label)) bad(place, `holds a damaged sign that cannot be shown. Type it again by hand. ${example}`);
    else if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(label)) bad(place, `has nothing to read in it. ${example}`);
    else if (unhide(label) !== label || STRAY_JOINER.test(label) || /\t/.test(label)) bad(place, `holds a hidden character, often from copying. Type it again by hand. ${example}`);
    else if (label !== label.trim()) bad(place, `has a space at the start or the end. Take it out. ${example}`);
    else if (label.length > MAX_LABEL) bad(place, `is ${label.length} long. Shorten it to ${MAX_LABEL} characters or fewer. ${example}`);
  }

  function checkAuto(offers: Group) {
    let before: { min: number; percent: number | null } | null = null;
    for (const [entry, at] of entries(offers, 'auto', MAX_OFFERS, AUTO_EXAMPLE)) {
      refuseUnknown(entry, at, ['minGoods', 'percentOff', 'label']);
      const min = whole(entry, at, ['minGoods', 0, MAX_MONEY, 500], ', ');
      const percent = whole(entry, at, ['percentOff', 1, MAX_PERCENT, 10], ', ');
      checkLabel(entry, at);
      if (min === null) continue;
      if (before && min === before.min) bad(`${at}, minGoods`, `₹${min} is already used by the offer above. Give each offer its own minimum, such as 500 and 1000.`);
      else if (before && min < before.min) bad(`${at}, minGoods`, 'put the offers in order, lowest minimum first, such as 500 and then 1000.');
      else if (before && percent !== null && before.percent !== null && percent < before.percent) {
        bad(`${at}, percentOff`, `${percent} is less than the ${before.percent} of the offer above, so a bigger order would get less off. Use the same number or a higher one, such as ${before.percent}.`);
      }
      before = { min, percent };
    }
  }

  function checkCodes(offers: Group) {
    const used = new Set<string>();
    for (const [entry, at] of entries(offers, 'codes', MAX_CODES, CODE_EXAMPLE)) {
      refuseUnknown(entry, at, ['code', 'percentOff', 'freeDelivery', 'minGoods', 'validFrom', 'validUntil']);

      const code = own(entry, 'code');
      if (isMissing(code)) bad(`${at}, code`, 'is missing. Write 4 to 16 capital letters and digits, such as "EXAMPLE10".');
      else if (typeof code !== 'string' || !/^[A-Z0-9]{4,16}$/.test(code)) {
        bad(`${at}, code`, 'must be 4 to 16 capital letters and digits, without spaces or signs, such as "EXAMPLE10".');
      } else if (used.has(code)) bad(`${at}, code`, 'is already used above. Give each code its own name, such as "EXAMPLE15".');
      else used.add(code);

      const has = (name: string) => own(entry, name) !== undefined;
      if (has('percentOff')) whole(entry, at, ['percentOff', 1, MAX_PERCENT, 10], ', ');
      if (has('minGoods')) whole(entry, at, ['minGoods', 0, MAX_MONEY, 300], ', ');
      const free = own(entry, 'freeDelivery');
      if (has('freeDelivery') && typeof free !== 'boolean') bad(`${at}, freeDelivery`, 'must be true or false, without quotes, such as true.');
      else if (has('percentOff') && free === true) bad(at, 'gives a percentage and free delivery. Keep one, not both, such as percentOff: 10.');
      else if (!has('percentOff') && free !== true) bad(at, 'gives nothing. Add percentOff: 10 or freeDelivery: true.');

      const days = ['validFrom', 'validUntil'].map((name) => {
        const day = own(entry, name);
        if (day === undefined) return null;
        if (isDay(day)) return day;
        bad(`${at}, ${name}`, 'must be a real day written year-month-day, such as "2027-01-31". Leave it out for no limit.');
        return null;
      });
      if (days[0] && days[1] && days[1] < days[0]) {
        bad(`${at}, validUntil`, `${days[1]} is before validFrom, ${days[0]}, so the code could never be used. Give a later day, such as "${days[0]}".`);
      }
    }
  }

  if (!isGroup(given)) {
    bad('settings', 'must be a group of settings, such as { shipping: { standard: 89, freeAbove: 599 }, ... }.');
    return { ok: false, problems };
  }
  refuseUnknown(given, '', [...Object.keys(GROUPS), 'offers']);

  const read = (name: string, example: string): Group | null => {
    const group = own(given, name);
    if (isGroup(group)) return group;
    bad(name, `${isMissing(group) ? 'is missing' : 'must be a group of values'}. Write it as { ${example} }.`);
    return null;
  };
  const numbers: Record<string, number | null> = {};
  for (const [name, fields] of Object.entries(GROUPS)) {
    const group = read(name, fields.map(([field, , , example]) => `${field}: ${example}`).join(', '));
    if (!group) continue;
    refuseUnknown(group, name, fields.map(([field]) => field));
    for (const field of fields) numbers[field[0]] = whole(group, name, field);
  }
  const { standard, freeAbove, bulkPitchQty: hint, quoteAboveQty: quote } = numbers;
  if (typeof standard === 'number' && typeof freeAbove === 'number' && freeAbove > 0 && freeAbove <= standard) {
    bad('shipping.freeAbove', `₹${freeAbove} would make delivery free for nearly every order. Write an amount more than the delivery charge, which is ₹${standard}, such as 599, or 0 for never free.`);
  }
  if (typeof hint === 'number' && typeof quote === 'number' && hint >= quote) {
    bad('cart.bulkPitchQty', `${hint} must be lower than cart.quoteAboveQty, which is ${quote}, or the bulk hint comes too late, such as 10 and 25.`);
  }

  const offers = read('offers', 'auto: [], codes: []');
  if (offers) {
    refuseUnknown(offers, 'offers', ['auto', 'codes']);
    checkAuto(offers);
    checkCodes(offers);
  }

  // Nothing unknown is left in it, so a copy holds the listed fields only.
  return problems.length ? { ok: false, problems } : { ok: true, settings: structuredClone(given) as unknown as SiteSettings };
}
