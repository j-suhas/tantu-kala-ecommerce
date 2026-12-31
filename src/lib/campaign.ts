/**
 * Festival campaigns (CMP-1 to CMP-3). Pure, and loaded in the browser too: no file access, no DOM,
 * no Node imports. The list is `src/config/campaigns.mjs`.
 *
 * Every period includes its first moment and excludes its last: a campaign runs from `startISO`
 * until just before `endISO`, and orders are "in time" until just before `cutoffISO`.
 */
import { SLUG_MAX, SLUG_RE } from '../config/taxonomy.mjs';
import { computeTotals, type PricedProduct, type PricingSettings } from './pricing.ts';
import type { Campaign } from './types.ts';

/** The current moment. Not text: text without a zone means a different moment on each phone. */
export type Now = Date | number;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const INDIA_OFFSET_MS = 5.5 * HOUR_MS;
const INDIA_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?\+05:30$/;
export const BANNER_MAX = 80;

/** Milliseconds for `2027-10-20T23:59+05:30`, or null when the text is not written like that. */
export function parseIndiaTime(text: unknown): number | null {
  if (typeof text !== 'string' || !INDIA_TIME.test(text)) return null;
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) return null;
  // Date.parse turns 30 February into 2 March: the day must read back as written.
  return new Date(ms + INDIA_OFFSET_MS).toISOString().slice(0, 16) === text.slice(0, 16) ? ms : null;
}

/** The three moments, or null when one can't be read. */
function periodOf(c: Campaign): { start: number; cutoff: number; end: number } | null {
  const start = parseIndiaTime(c.startISO);
  const cutoff = parseIndiaTime(c.cutoffISO);
  const end = parseIndiaTime(c.endISO);
  return start === null || cutoff === null || end === null ? null : { start, cutoff, end };
}

/** True from the cutoff on. A cutoff that can't be read counts as passed: nothing is promised. */
export function isPastCutoff(campaign: Pick<Campaign, 'cutoffISO'>, now: Now): boolean {
  const cutoff = parseIndiaTime(campaign.cutoffISO);
  return cutoff === null || !(Number(now) < cutoff);
}

/** Whole days and hours until the cutoff (both 0: under an hour), or null once it has passed. */
export function timeLeft(campaign: Pick<Campaign, 'cutoffISO'>, now: Now): { days: number; hours: number } | null {
  if (isPastCutoff(campaign, now)) return null;
  const left = parseIndiaTime(campaign.cutoffISO)! - Number(now);
  return { days: Math.floor(left / DAY_MS), hours: Math.floor((left % DAY_MS) / HOUR_MS) };
}

/** Every campaign running now: open cutoffs first, the nearest one first of all. */
export function activeCampaigns(campaigns: readonly Campaign[], now: Now): Campaign[] {
  const at = Number(now);
  return campaigns
    .filter((c) => {
      const p = periodOf(c);
      return p !== null && at >= p.start && at < p.end;
    })
    .sort(
      (a, b) =>
        Number(isPastCutoff(a, at)) - Number(isPastCutoff(b, at)) ||
        parseIndiaTime(a.cutoffISO)! - parseIndiaTime(b.cutoffISO)!,
    );
}

/** The campaign running now for an occasion (slug, such as `diwali`), or null. */
export function activeCampaign(campaigns: readonly Campaign[], occasion: string, now: Now): Campaign | null {
  return activeCampaigns(campaigns, now).find((c) => c.occasionTag === `occasion:${occasion}`) ?? null;
}

/**
 * Would a parcel taking `days` arrive at or after the campaign's end? Also true when that can't be
 * worked out, because this only drives a warning. It does not check that the campaign is running.
 */
export function arrivesAfterEnd(campaign: Pick<Campaign, 'endISO'>, days: number, now: Now): boolean {
  const end = parseIndiaTime(campaign.endISO);
  return end === null || !(Number(now) + days * DAY_MS < end);
}

/** A product, with the stock the cart holds an `available` piece to (`lineIssues` in components/checkout/view.ts). */
export type OfferProduct = PricedProduct & { stock?: number | null };

/** The engine's limit for one line. */
const MAX_LINE_QTY = 1000;

/** How many of a piece one order can hold. Made-to-order pieces are not counted from stock, but 0 is sold out. */
function mostOf(product: OfferProduct): number {
  if (product.stock === 0) return 0;
  const status = String(product.status ?? '').trim().toLowerCase();
  const counted = (status === '' || status === 'available') && typeof product.stock === 'number';
  return counted ? Math.min(MAX_LINE_QTY, Math.max(0, Math.floor(product.stock!))) : MAX_LINE_QTY;
}

/**
 * Can any piece get the automatic offer in an order that is paid at checkout? The pricing engine
 * decides. Each full-price piece is tried in growing orders, filled with other pieces dearest first
 * (the offer's minimum counts every piece), within stock and the largest paid order.
 */
export function anyPieceGetsOffer(products: OfferProduct[], settings: PricingSettings, now: Now): boolean {
  const price = (lines: { slug: string; qty: number }[]) => computeTotals({ lines, products, settings, now });

  const payable: { slug: string; unitPrice: number; fullPrice: boolean; limit: number }[] = [];
  for (const product of products) {
    const limit = mostOf(product);
    const one = price([{ slug: product.slug, qty: 1 }]);
    if (limit > 0 && one.ok && !one.quoteOnly) payable.push({ ...one.lines[0], limit });
  }
  const dearestFirst = [...payable].sort((a, b) => b.unitPrice - a.unitPrice);
  const most = settings.cart.quoteAboveQty;

  const offered = (lines: { slug: string; qty: number }[]) => {
    const total = price(lines);
    return total.ok && total.offer?.source === 'auto' && total.discount > 0;
  };

  /** Starts with `first` of the piece, then adds one line at a time: a smaller order may qualify. */
  const fills = (piece: (typeof payable)[number], first: number) => {
    const lines = [{ slug: piece.slug, qty: first }];
    if (offered(lines)) return true;
    let room = most - first;
    for (const other of dearestFirst) {
      const qty = Math.min(other.limit - (other === piece ? first : 0), room);
      if (qty <= 0) continue;
      room -= qty;
      if (other === piece) lines[0].qty += qty;
      else lines.push({ slug: other.slug, qty });
      if (offered(lines)) return true;
    }
    return false;
  };

  return payable.some((piece) => piece.fullPrice && (fills(piece, Math.min(piece.limit, most)) || fills(piece, 1)));
}

/* ------------------------------- Build check ------------------------------- */

const FILE = 'src/config/campaigns.mjs';
const FIELDS = ['id', 'name', 'occasionTag', 'startISO', 'endISO', 'cutoffISO', 'bannerText'];
/** A sales goal under any spelling. The file is public (THREATS R-21). */
const PRIVATE_KEY = /revenue[\s_-]*target/i;
const EXAMPLE_TIME = '2027-10-20T23:59+05:30';

function isGroup(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function privateKeys(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) =>
    PRIVATE_KEY.test(key) ? [key] : privateKeys(inner),
  );
}

/**
 * Everything wrong with the campaign list, in plain words; `[]` when the build may go on.
 * `occasions` is `taxonomy.occasions`.
 */
export function campaignProblems(campaigns: unknown, { occasions }: { occasions: { slug: string }[] }): string[] {
  if (!Array.isArray(campaigns)) {
    return [`${FILE}: the campaign list is not a list. Write it between square brackets: [] for none.`];
  }
  const known = occasions.map((o) => `occasion:${o.slug}`);
  const problems: string[] = [];
  const ids = new Set<string>();
  const periods: { who: string; tag: string; start: number; end: number }[] = [];

  // Array.from, not forEach on the list: forEach skips the hole that a doubled comma leaves.
  Array.from(campaigns as unknown[]).forEach((entry, index) => {
    const number = `campaign number ${index + 1}`;
    if (!(index in campaigns)) {
      problems.push(`${number}: is empty. Look for two commas in a row and remove one.`);
      return;
    }
    if (!isGroup(entry)) {
      problems.push(`${number}: is not a campaign. Write it as { id: ..., name: ..., ... }.`);
      return;
    }
    const id = typeof entry.id === 'string' ? entry.id : '';
    const who = id ? `campaign "${id}"` : typeof entry.name === 'string' && entry.name.trim() ? `${number} ("${entry.name}")` : number;
    const bad = (text: string) => problems.push(`${who}: ${text}`);

    for (const key of privateKeys(entry)) bad(`remove "${key}". This file is public; keep sales goals in the Sheet.`);
    for (const key of Object.keys(entry)) {
      if (!FIELDS.includes(key) && !PRIVATE_KEY.test(key)) bad(`remove "${key}". A campaign has only ${FIELDS.join(', ')}.`);
    }

    if (!SLUG_RE.test(id) || id.length > SLUG_MAX) {
      const hint = typeof entry.occasionTag === 'string' ? entry.occasionTag.replace('occasion:', '') : 'diwali';
      bad(`id must be small letters, numbers and hyphens, such as "${hint}-2027".`);
    } else if (ids.has(id)) {
      bad('this id is already used above. Give each campaign its own id, such as the year at the end.');
    }
    ids.add(id);

    if (typeof entry.name !== 'string' || !entry.name.trim()) bad('name is missing. Write what you call it, such as "Diwali 2027".');

    const tag = typeof entry.occasionTag === 'string' ? entry.occasionTag : '';
    if (!known.includes(tag)) bad(`occasionTag must be one of ${known.join(', ')}.`);

    const banner = entry.bannerText;
    if (typeof banner !== 'string' || !banner.trim()) {
      bad(`bannerText is missing. Write the one line shown at the top of the site, up to ${BANNER_MAX} characters.`);
    } else if ([...banner].length > BANNER_MAX) {
      bad(`bannerText has ${[...banner].length} characters. Shorten it to ${BANNER_MAX} or fewer.`);
    }

    const [start, cutoff, end] = ['startISO', 'cutoffISO', 'endISO'].map((field) => {
      const ms = parseIndiaTime(entry[field]);
      if (ms === null) bad(`${field} must be a real date and time in India time, written like ${EXAMPLE_TIME}.`);
      return ms;
    });
    if (start !== null && cutoff !== null && cutoff <= start) bad('cutoffISO must be after startISO.');
    if (cutoff !== null && end !== null && end <= cutoff) bad('endISO must be after cutoffISO.');

    if (start !== null && end !== null && tag) {
      for (const other of periods) {
        if (other.tag === tag && start < other.end && other.start < end) {
          bad(`runs at the same time as ${other.who} for ${tag}. Start one at or after the moment the other ends.`);
        }
      }
      periods.push({ who, tag, start, end });
    }
  });

  return problems.map((problem) => `${FILE}: ${problem}`);
}
