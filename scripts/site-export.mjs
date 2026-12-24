// Checks the reply of `site.export` (LLD-05 §3; contract.json) before the build uses it. The Google side
// checks too; this is the second lock, because the result goes on public pages (THREATS R-34, R-47, R-48).
import { unhide } from '../src/lib/api-guards.ts';
import { checkSettings, isDay } from '../src/lib/settings-schema.ts';
import { BuildStop } from './build-target.mjs';
import { RULES } from './ci/check-pii.mjs';

const isGroup = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v, rule, max) => typeof v === 'string' && v.length <= max && rule.test(v);
/** Text as the contract leaves it after cleaning: nothing hidden, no spaces outside, something in it. */
const isClean = (v, max) => isText(v, /[\p{L}\p{N}\p{P}\p{S}]/u, max) && unhide(v) === v && v.trim() === v && !/[\t\r]/.test(v);

/** Digits of every script as 0 to 9, wide and round signs as normal ones, invisible signs out. */
const normal = (v) =>
  unhide(v.normalize('NFKC'))
    .replace(/[\p{Cf}\p{M}]/gu, '')
    .replace(/\p{Nd}/gu, (digit) => {
      // Digits stand in rows of ten, from 0 to 9.
      let value = 0;
      while (/\p{Nd}/u.test(String.fromCodePoint(digit.codePointAt(0) - value - 1))) value++;
      return String(value % 10);
    });

/**
 * Groups of digits side by side that make an Indian mobile number together: "98 765-43210". A comma counts only
 * before three digits or more, or a list of sizes (6, 7, 8, 9, 10, 11, 12) would be a number.
 */
function holdsPhone(text) {
  for (const [run] of text.matchAll(/\d+(?:(?:[\s.()/_+~*|·•\p{Pd}]{1,3}|,\s?(?=\d{3}))\d+)*/gu)) {
    const groups = run.match(/\d+/g);
    for (let from = 0; from < groups.length; from++) {
      let digits = '';
      for (let to = from; to < groups.length && digits.length < 12; to++) {
        digits += groups[to];
        if (/^(?:91|0)?[6-9]\d{9}$/.test(digits)) return true;
      }
    }
  }
  return false;
}

/**
 * The rules of check:pii, without its list of allowed values: that list is for the shop's own pages. They
 * see a line break as a space, so a number split over two lines is found too.
 */
const PERSONAL = RULES.filter((rule) => ['phone', 'email', 'upi-id'].includes(rule.name));
const isPersonal = (v) => holdsPhone(normal(v)) || [v, normal(v)].some((text) => PERSONAL.some((rule) => rule.re.test(text)));

function only(group, names, where) {
  // Names are not shown: a name nobody expects could hold anything.
  const extra = Object.keys(group).filter((name) => !names.includes(name)).length;
  if (extra) {
    throw new BuildStop(`The order script sent ${extra} field(s) in ${where} that the site does not know, so nothing of it is used. The script and the site are probably not the same version: update the older one.`);
  }
}

const REVIEW = {
  productSlug: ['a product slug, such as "red-rakhi"', (v) => isText(v, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, 60)],
  rating: ['a whole number from 1 to 5', (v) => Number.isInteger(v) && v >= 1 && v <= 5],
  text: ['1 to 500 characters of plain text', (v) => isClean(v, 500)],
  displayName: ['1 to 40 characters on one line, or empty', (v) => v === undefined || (isClean(v, 40) && !v.includes('\n'))],
  date: ['a real day', isDay],
};

function checkReview(review, number) {
  if (!isGroup(review)) throw new BuildStop(`The order script sent a review (number ${number}) that cannot be read.`);
  // The place in the reply says little to someone looking at the tab: product and date find the row.
  const about = ['productSlug', 'date'].map((name) => review[name]).filter((v, i) => (i ? isDay(v) : REVIEW.productSlug[1](v) && !isPersonal(v)));
  const where = `review ${number}${about.length ? ` (${about.join(', ')})` : ''}`;
  only(review, Object.keys(REVIEW), where);
  for (const [name, [rule, isGood]] of Object.entries(REVIEW)) {
    if (!isGood(review[name])) throw new BuildStop(`${name} of ${where} must be ${rule}. Correct it in the Reviews tab, or take the tick off "approved" there.`);
  }
  if (isPersonal(review.text) || isPersonal(review.displayName ?? '')) {
    throw new BuildStop(`The text or name of ${where} looks like it holds a phone number or an email address. Take it out in the Reviews tab, or take the tick off "approved" there.`);
  }
}

/** The `data` of a good reply as { settings, reviews, settingsVersion }, or a BuildStop that says what to do. */
export function checkExport(data) {
  if (!isGroup(data)) throw new BuildStop('The order script sent a reply without data.');
  only(data, ['settings', 'reviews', 'settingsVersion'], 'the reply');
  const { settings, reviews, settingsVersion } = data;
  if (!isText(settingsVersion, /^[A-Za-z0-9][A-Za-z0-9._-]*$/, 40)) throw new BuildStop('The order script sent no usable settings version.');

  const checked = checkSettings(settings);
  if (!checked.ok) {
    throw new BuildStop(`Settings in the Sheet are not allowed. Correct them in the Settings tab, then publish again:\n${checked.problems.map((p) => `  - ${p}`).join('\n')}`);
  }
  if (checked.settings.offers.auto.some((offer) => isPersonal(offer.label))) {
    throw new BuildStop('A label in offers.auto looks like it holds a phone number or an email address. Take it out in the Settings tab.');
  }

  if (!Array.isArray(reviews) || reviews.length > 500) throw new BuildStop('The order script sent no list of at most 500 reviews.');
  reviews.forEach((review, i) => checkReview(review, i + 1));
  return { settings: checked.settings, reviews, settingsVersion };
}

/**
 * What to do with the text of an answer: use its `data`, try again because of `retry` (words for the
 * warning), or stop (thrown).
 */
export function readReply(text) {
  let reply;
  try {
    reply = JSON.parse(text);
  } catch {
    return { retry: 'the answer was not one of the order script' }; // a Google error page
  }
  if (reply?.ok === true) {
    only(reply, ['ok', 'data', 'serverTime'], 'the reply');
    return { data: checkExport(reply.data) };
  }
  if (reply?.ok !== false) return { retry: 'the answer was not one of the order script' };

  const { code, retryable } = isGroup(reply.error) ? reply.error : {};
  if (code === 'SERVER' && retryable === true) return { retry: 'the order script was busy' };
  if (code === 'SERVER') {
    throw new BuildStop(
      'The order script says that a setting in the Sheet is not allowed or is missing. It does not say which one. Look in the Settings tab, correct it, then publish again. Every amount is a whole number without a sign:\n' +
        '  - shipping.standard: 0 to 500\n' +
        '  - shipping.freeAbove: 0 for never free, or more than the delivery charge, up to 10,000\n' +
        '  - giftWrap.fee: 0 to 500\n' +
        '  - percentOff of every offer and code: 1 to 50\n' +
        '  - no row there twice, and none missing',
    );
  }
  // RATE_LIMITED: the script counts wrong tokens only, so a right one never gets it (LLD-06 §2a).
  if (code === 'NOT_FOUND' || code === 'RATE_LIMITED') {
    throw new BuildStop('The order script does not accept the build token. The token at Cloudflare (BUILD_TOKEN for the live site, PREVIEW_BUILD_TOKEN for previews) must be the same as BUILD_TOKEN in the Script Properties of that script.');
  }
  throw new BuildStop('The address answers, but not as the order script should. It is probably the address of the old script.');
}
