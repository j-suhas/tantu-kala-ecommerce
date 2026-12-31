// The checks on requests and replies, for both sides. `replyProblems` runs on the example replies here,
// and F-6 runs it on what its handlers really return. Node built-ins only, like load.mjs.
import { clean, contract, realDay } from './load.mjs';

/**
 * Every field a reply may have, written out by hand. contract.json holds the same names with their
 * limits; a name that is only there, or only here, is an error. So a new reply field needs a change in
 * this list too, and that change goes past tk-security.
 */
export const REPLY_FIELDS = {
  'order.create': ['ref', 'total', 'status', 'claimToken'],
  'order.claimPaid': ['status'],
  'order.status': ['status', 'updatedAt', 'courier', 'trackingNumber', 'trackingUrl'],
  'order.payInfo': ['amount'],
  'request.create': ['requestId', 'uploadTokens', 'uploadTokens[]'],
  'request.uploadPhoto': ['ok'],
  'review.create': ['reviewId', 'uploadTokens', 'uploadTokens[]'],
  'campaign.remaining': ['unitsRemaining'],
  'event.log': ['ok'],
  'site.export': [
    'settingsVersion',
    'settings.shipping.standard',
    'settings.shipping.freeAbove',
    'settings.giftWrap.fee',
    'settings.giftMessage.maxLength',
    'settings.cart.bulkPitchQty',
    'settings.cart.quoteAboveQty',
    'settings.offers.auto',
    'settings.offers.auto[].minGoods',
    'settings.offers.auto[].percentOff',
    'settings.offers.auto[].label',
    'settings.offers.codes',
    'settings.offers.codes[].code',
    'settings.offers.codes[].percentOff',
    'settings.offers.codes[].freeDelivery',
    'settings.offers.codes[].minGoods',
    'settings.offers.codes[].validFrom',
    'settings.offers.codes[].validUntil',
    'reviews',
    'reviews[].productSlug',
    'reviews[].rating',
    'reviews[].text',
    'reviews[].displayName',
    'reviews[].date',
  ],
};

/** The same for the extra fields of an error, next to code, message and retryable. */
export const ERROR_FIELDS = {
  INVALID_FIELD: ['field'],
  PRICE_CHANGED: [
    'detail.totals.itemsSubtotal',
    'detail.totals.discount',
    'detail.totals.delivery',
    'detail.totals.wrapFee',
    'detail.totals.total',
    'detail.lines',
    'detail.lines[].index',
    'detail.lines[].slug',
    'detail.lines[].unitPrice',
    'detail.lines[].lineTotal',
    'detail.offerLabel',
    'detail.codeStatus',
  ],
  UNAVAILABLE: ['detail.slugs', 'detail.slugs[]'],
  QUOTE_REQUIRED: ['detail.reason'],
};

/** Names that may never be in a reply. A second net: the lists above already refuse any new name. */
const PERSONAL =
  /^(name|displayName|customerName|firstName|lastName|recipient|phone|mobile|address|pincode|city|state|email|company|contact|customer|note|giftMessage|description|payee|payeeName|vpa|upi|upiId|ownerNotes|revenueTarget|approved|consent)$/i;
/** Exceptions: the name a customer chose to show in an approved review (PST-2), and a settings group. */
const PUBLISHED = new Set(['site.export reviews[].displayName', 'site.export settings.giftMessage']);

/** Ten digits that could be an Indian mobile number, or an @. */
const PHONE_LIKE = /[6-9]\d{9}|@/;
/**
 * A tracking number can hold such digits and be a real one, so there only a cell that is a phone counts. Its
 * link is looked at without the number.
 */
function looksPersonal(action, path, value, reply) {
  if (action !== 'order.status') return PHONE_LIKE.test(value);
  const number = String(reply.data?.trackingNumber ?? '');
  if (path === 'data.trackingNumber') return [value.replace(/-/g, ''), ...value.split('-')].some((part) => /@|^(?:(?:0{0,2}91|0)?[6-9]\d{9})+$/.test(part));
  if (path === 'data.trackingUrl' && number) return PHONE_LIKE.test(value.replaceAll(number, ''));
  return PHONE_LIKE.test(value);
}

const lastName = (path) => path.split('.').at(-1);
export const isPersonal = (action, path) => PERSONAL.test(lastName(path)) && !PUBLISHED.has(`${action} ${path}`);

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Every value with its path: `items[].qty` for the table, `items[0].qty` for an error. The name of a
 * personalisation field is a value too, with the path `items[].personalisation.{name}`.
 */
export function walk(value, path = '', at = '', out = []) {
  if (path) out.push({ path, at, value });
  if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[]`, `${at}[${i}]`, out));
  else if (isObject(value))
    for (const [k, v] of Object.entries(value)) {
      const free = path.endsWith('.personalisation');
      if (free) out.push({ path: `${path}.{name}`, at, value: k });
      walk(v, path ? `${path}.${free ? '*' : k}` : k, at ? `${at}.${k}` : k, out);
    }
  return out;
}

/** What is wrong with one value, or null. */
export function valueProblem(v, spec, specs = contract) {
  if (v === null) return spec.orNull ? null : 'null';
  const outside = (n) => n < spec.min || n > spec.max;
  const whole = Number.isSafeInteger(v) && !outside(v);
  if (spec.rule === 'bool') return typeof v === 'boolean' ? null : 'not true or false';
  if (spec.rule === 'whole') return whole ? null : 'not a whole number in range';
  if (spec.rule === 'band') return v === 'plenty' || whole ? null : 'not in the band';
  if (spec.rule === 'list') return Array.isArray(v) && !outside(v.length) ? null : 'not a list of the right length';
  if (spec.rule === 'map') return isObject(v) && !outside(Object.keys(v).length) ? null : 'not a map of the right size';
  if (typeof v !== 'string') return 'not text';
  const cleaned = ['line', 'text', 'name'].includes(spec.rule) ? clean(v, spec.rule) : v;
  if (outside(cleaned.length)) return `length ${cleaned.length} is not ${spec.min} to ${spec.max}`;
  if (!new RegExp(specs.rules[spec.rule], 'u').test(cleaned)) return `breaks the ${spec.rule} rule`;
  if (['date', 'time'].includes(spec.rule) && !realDay(cleaned)) return 'not a real day';
  return null;
}

/** Problems of an object against its table: unlisted fields, bad values, missing fields. */
export function tableProblems(value, specs) {
  const found = walk(value);
  const known = Object.keys(specs);
  const problems = [];
  for (const { path, at, value: v } of found) {
    const spec = specs[path];
    if (spec) {
      const p = valueProblem(v, spec);
      if (p) problems.push(`${at}: ${p}`);
    } else if (!(isObject(v) && known.some((k) => k.startsWith(`${path}.`))) && !(isObject(v) && path.endsWith('[]'))) {
      problems.push(`${at}: not in the table`);
    }
  }
  for (const [path, spec] of Object.entries(specs)) {
    const cut = path.lastIndexOf('.');
    const name = path.slice(cut + 1);
    if (spec.needed === 'no' || name.endsWith('[]')) continue;
    if (path === 'description' && value.type === 'bulk' && value.cart?.length) continue;
    // A field inside an optional part is needed only when that part is there.
    const parents = cut < 0 ? [{ at: '', value }] : found.filter((x) => x.path === path.slice(0, cut));
    const optionalParent = /^(cart|delivery|source)\b/.test(path) || path.includes('[]');
    if (parents.length === 0 && !optionalParent) problems.push(`${path}: missing`);
    for (const p of parents)
      if (!isObject(p.value) || p.value[name] === undefined) problems.push(`${p.at ? `${p.at}.` : ''}${name}: missing`);
  }
  return problems;
}

/** Everything wrong with a request object. */
export function requestProblems(request) {
  if (!Object.hasOwn(contract.actions, request.action)) return ['action: unknown'];
  const spec = contract.actions[request.action];
  const problems = [];
  const keys = ['v', 'action', ...(spec.key ? ['key'] : []), 'buildId', 'hp', 'payload'].sort().join();
  if (Object.keys(request).sort().join() !== keys) problems.push(`envelope: fields are not ${keys}`);
  if (request.v !== 1) problems.push('v: not 1');
  for (const field of ['key', 'buildId', 'hp']) {
    const p = (field !== 'key' || spec.key) && valueProblem(request[field], contract.envelope[field]);
    if (p) problems.push(`${field}: ${p}`);
  }
  const max = contract.maxBody[request.action] ?? contract.maxBody.other;
  if (JSON.stringify(request).length > max) problems.push('body: too long');
  return [...problems, ...tableProblems(request.payload, spec.fields)];
}

/** Everything wrong with a reply. A field that is not in the lists at the top is wrong, whoever listed it. */
export function replyProblems(action, reply, specs = contract) {
  if (!Object.hasOwn(REPLY_FIELDS, action)) return [`${action}: no list of reply fields`];
  const spec = specs.actions[action];
  const problems = [];
  const sameList = (what, listed, fixed) => {
    for (const f of listed) if (!fixed.includes(f)) problems.push(`${what} ${f}: not in the fixed list in guards.mjs`);
    for (const f of fixed) if (!listed.includes(f)) problems.push(`${what} ${f}: not in contract.json`);
  };
  sameList(action, Object.keys(spec.reply), REPLY_FIELDS[action]);
  for (const { path, at, value } of walk(reply)) {
    if (isPersonal(action, path.replace(/^data\./, ''))) problems.push(`${at}: personal field`);
    if (typeof value === 'string' && looksPersonal(action, path, value, reply)) problems.push(`${at}: looks like a phone, email or UPI ID`);
  }
  const keys = Object.keys(reply).join();
  if (reply.ok === true) {
    if (keys !== 'ok,data,serverTime') problems.push(`reply: fields are ${keys}`);
    if (valueProblem(reply.serverTime, { rule: 'time', min: 20, max: 24 })) problems.push('serverTime: bad');
    return [...problems, ...tableProblems(reply.data, spec.reply)];
  }
  if (keys !== 'ok,error') problems.push(`reply: fields are ${keys}`);
  const { code, message, retryable, ...extra } = reply.error;
  if (!spec.codes.includes(code)) problems.push(`code: ${code} is not for ${action}`);
  if (typeof message !== 'string' || message.length < 5 || message.length > 200 || /[<>{}]/.test(message)) problems.push('message: bad');
  // Always a real true or false: SERVER can be either, RATE_LIMITED is true, every other code false.
  if (typeof retryable !== 'boolean') problems.push('retryable: not true or false');
  else if (code !== 'SERVER' && retryable !== (code === 'RATE_LIMITED')) problems.push(`retryable: wrong for ${code}`);
  sameList(code, Object.keys(specs.errorFields[code] ?? {}), ERROR_FIELDS[code] ?? []);
  return [...problems, ...tableProblems(extra, specs.errorFields[code] ?? {})];
}
