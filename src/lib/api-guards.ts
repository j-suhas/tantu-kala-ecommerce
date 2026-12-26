/**
 * Checks every reply of the order script before a page sees it (LLD-05 §2 to §4a). The rules are those of
 * tests/contracts/contract.json; api-guards.test.ts compares the two. What comes out holds the listed
 * fields only, so a page cannot show or use anything else a reply carries (R-05).
 */
import type { ApiAction, ApiActions, ApiResult, ClientErrorCode, ErrorCode } from './types.ts';

/** Gives the value back, cleaned where the contract cleans it, or `undefined` when it breaks its rule. */
type Check = (v: any) => unknown;

const HIDDEN =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u061C\u115F\u1160\u200B\u200E\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu;

/** Takes out the hidden characters of the contract's cleaning rule (LLD-05 §4a, 1). */
export const unhide = (v: string): string => v.replace(HIDDEN, '');

const text =
  (rule: RegExp, max = 99): Check =>
  (v) =>
    typeof v === 'string' && v.length <= max && rule.test(v) ? v : undefined;
const line =
  (max: number): Check =>
  (v) => {
    if (typeof v !== 'string') return;
    const clean = unhide(v.replace(/\r\n?|[\t\n]/g, ' ')).trim();
    return clean.length <= max && /[\p{L}\p{N}\p{P}\p{S}]/u.test(clean) ? clean : undefined;
  };
const whole =
  (min: number, max = 9999999): Check =>
  (v) =>
    Number.isInteger(v) && v >= min && v <= max ? v : undefined;
const orNull =
  (check: Check): Check =>
  (v) =>
    v === null ? null : check(v);
const list =
  (check: Check, min: number, max: number): Check =>
  (v) => {
    if (!Array.isArray(v) || v.length < min || v.length > max) return;
    const out = v.map(check);
    return out.includes(undefined) ? undefined : out;
  };
/** The fields named here and no others; a name that ends in "?" may be missing. */
const fields =
  (shape: Record<string, Check>): Check =>
  (v) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return;
    const out: Record<string, unknown> = {};
    for (const [key, check] of Object.entries(shape)) {
      const name = key.replace('?', '');
      if (v[name] === undefined && name !== key) continue;
      out[name] = check(v[name]);
      if (out[name] === undefined) return;
    }
    return out;
  };

const slug = text(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 60);
const token = text(/^[\w-]{22}$/);
const money = whole(0);
const amount = whole(1);
const isTrue: Check = (v) => (v === true ? v : undefined);
const status = text(/^(?:Placed|Payment claimed|Paid|In making|Shipped|Delivered|Cancelled|Expired)$/);
const id = (prefix: string) => text(new RegExp(`^${prefix}-\\d{6}-[A-HJ-NP-Z2-9]{4}$`));
const time: Check = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v)) return;
  // 2026-02-30 has the right shape; Date moves it to March or refuses it.
  const at = new Date(v);
  return !Number.isNaN(+at) && at.toISOString().slice(0, 10) === v.slice(0, 10) ? v : undefined;
};

/**
 * What `data` holds, and the codes the action may answer with next to RATE_LIMITED and SERVER. One constant for each
 * action, so that a page carries only the rules of the actions it sends.
 */
export type Rule = [Check, ErrorCode[]];
export const CREATE: Rule = [
  fields({
    ref: text(/^TK-(?:\d{6}-[A-HJ-NP-Z2-9]{4}|\d{4}-[\dA-F]{4})$/),
    total: amount,
    status,
    claimToken: token,
  }),
  ['INVALID_FIELD', 'PRICE_CHANGED', 'UNAVAILABLE', 'QUOTE_REQUIRED'],
];
export const CLAIM: Rule = [fields({ status }), ['NOT_FOUND']];
export const STATUS: Rule = [
  fields({
    status,
    updatedAt: time,
    'courier?': line(60),
    'trackingNumber?': text(/^[A-Za-z\d][A-Za-z\d-]{3,39}$/),
    'trackingUrl?': text(/^https:\/\/[A-Za-z\d.-]+(?:\/[^\s"'<>]*)?$/, 300),
  }),
  ['NOT_FOUND'],
];
export const PAY_INFO: Rule = [fields({ amount }), ['NOT_FOUND', 'ALREADY_PAID', 'CLOSED']];
export const REQUEST: Rule = [fields({ requestId: id('RQ'), uploadTokens: list(token, 0, 5) }), ['INVALID_FIELD']];
export const PHOTO: Rule = [fields({ ok: isTrue }), ['INVALID_FIELD', 'NOT_FOUND']];
export const REVIEW: Rule = [fields({ reviewId: id('RV'), uploadTokens: list(token, 0, 3) }), ['NOT_FOUND']];
export const REMAINING: Rule = [
  fields({ unitsRemaining: (v) => (v === 'plenty' ? v : whole(0, 10)(v)) }),
  ['NOT_FOUND'],
];
const REPLIES: Record<Exclude<ApiAction, 'site.export' | 'event.log'>, Rule> = {
  'order.create': CREATE,
  'order.claimPaid': CLAIM,
  'order.status': STATUS,
  'order.payInfo': PAY_INFO,
  'request.create': REQUEST,
  'request.uploadPhoto': PHOTO,
  'review.create': REVIEW,
  'campaign.remaining': REMAINING,
};

const EXTRAS: { [C in ErrorCode]?: Record<string, Check> } = {
  INVALID_FIELD: { field: text(/^[A-Za-z\d]+(?:\[\d{1,2}\])?(?:\.[A-Za-z\d-]+)*$/, 120) },
  PRICE_CHANGED: {
    detail: fields({
      totals: fields({ itemsSubtotal: money, discount: money, delivery: money, wrapFee: money, total: money }),
      lines: list(fields({ index: whole(0, 49), slug, unitPrice: amount, lineTotal: amount }), 1, 50),
      offerLabel: orNull(line(80)),
      codeStatus: orNull(
        text(/^(?:applied|unknown|not-started|expired|below-minimum|no-full-price|not-better)$/),
      ),
    }),
  },
  UNAVAILABLE: { detail: fields({ slugs: list(slug, 1, 50) }) },
  QUOTE_REQUIRED: { detail: fields({ reason: text(/^(?:large-item|quantity)$/) }) },
};

/** A result for "no usable reply" (LLD-05 §5). */
export const noReply = (code: ClientErrorCode) => ({
  ok: false as const,
  error: { code, retryable: code !== 'HONEYPOT' },
});

export type BrowserAction = keyof typeof REPLIES;

/** For tests and tools: finds the rule by the name of the action. Pages use `checkWith`. */
export const checkReply = <A extends BrowserAction>(action: A, body: string): ApiResult<A> => checkWith<A>(REPLIES[action], body);

export function checkWith<A extends BrowserAction>([data, codes]: Rule, body: string): ApiResult<A> {
  const bad = noReply('BAD_REPLY');
  let reply: any;
  try {
    reply = JSON.parse(body);
  } catch {
    return bad; // a Google error page
  }
  if (reply?.ok === true) {
    const { serverTime } = reply;
    if (!time(serverTime) || !fields({})(reply.data)) return bad;
    if (Object.keys(reply.data).length === 0) return noReply('HONEYPOT');
    const checked = data(reply.data) as ApiActions[A]['data'] | undefined;
    return checked ? { ok: true, data: checked, serverTime } : bad;
  }
  if (reply?.ok !== false) return bad;
  const code = reply.error?.code;
  if (![...codes, 'RATE_LIMITED', 'SERVER'].includes(code)) return bad;
  const error = fields({
    code: (v) => v,
    // Any text, also with a tag in it: pages write it as text, never as HTML (R-34).
    message: text(/[^]/, 200),
    // SERVER says it itself, RATE_LIMITED can always work later, no other refusal can.
    retryable: (v) => (v === (code === 'RATE_LIMITED') || (code === 'SERVER' && v === true) ? v : undefined),
    ...EXTRAS[code as ErrorCode],
  })(reply.error);
  return error ? ({ ok: false, error } as ApiResult<A>) : bad;
}
