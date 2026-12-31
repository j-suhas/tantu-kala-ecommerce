/**
 * One link per video (VIDEO-1, RCH-4): a page address with the four tracking words that
 * `src/scripts/site.ts` reads. Pure: no file access, no config import. Errors are written for the owner.
 */
import { absolute, occasionPage, product as productPath } from './urls.ts';

export const VIDEO_SOURCES = ['instagram', 'whatsapp', 'google', 'youtube', 'facebook'] as const;

/** The order script keeps 60 characters of a tracking word (`apps-script/Contract.gs`), fewer than the page's 80. */
const MAX = 60;
const ALLOWED = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
/** What the order script drops as personal data: ten digits, or the start of an order reference (R-27). */
const PERSONAL = /(?:\d[\s._-]*){10}|TK-\d{6}/i;

export interface VideoLinkData {
  siteUrl: string;
  /** The entries of `products.json`, as they are. */
  products: readonly Record<string, unknown>[];
  taxonomy: { occasions: readonly { slug: string }[] };
}

export interface VideoLinkRequest {
  /** An occasion or a product, by its name in the address. An occasion wins over a product of the same name. */
  page: string;
  video: string;
  source?: string;
  campaign?: string;
}

/** The same rule as `src/data/products.ts`: a product has a page unless it is hidden or unfinished. */
export function linkablePages(products: VideoLinkData['products'], taxonomy: VideoLinkData['taxonomy']) {
  const text = (value: unknown) => String(value ?? '').trim();
  return {
    occasions: taxonomy.occasions.map((o) => o.slug),
    products: products
      .filter((p) => text(p.slug) && text(p.name) && text(p.image) && text(p.status).toLowerCase() !== 'hidden')
      .map((p) => text(p.slug)),
  };
}

function word(value: string, what: string): string {
  const fail = (why: string) => new Error(`The ${what} ${JSON.stringify(value)} cannot be used: ${why}`);
  if (!ALLOWED.test(value)) {
    throw fail('use English letters, digits, dot, underscore and hyphen, with no spaces, and start with a letter or a digit.');
  }
  if (value.length > MAX) throw fail(`it has ${value.length} characters. Use ${MAX} or fewer.`);
  if (PERSONAL.test(value)) {
    throw fail('it has many digits in a row, so the order would read it as a phone number or an order number and drop it. Use fewer digits.');
  }
  return value;
}

export function videoLink(request: VideoLinkRequest, { siteUrl, products, taxonomy }: VideoLinkData): string {
  const { page, source = 'instagram' } = request;
  const pages = linkablePages(products, taxonomy);
  const path = pages.occasions.includes(page) ? occasionPage(page) : pages.products.includes(page) ? productPath(page) : null;
  if (path === null) {
    const list = (names: string[]) => names.map((name) => `  ${name}`).join('\n') || '  (none)';
    throw new Error(
      `No page called ${JSON.stringify(page)}.\nOccasions:\n${list(pages.occasions)}\nProducts:\n${list(pages.products)}`,
    );
  }
  if (!(VIDEO_SOURCES as readonly string[]).includes(source)) {
    throw new Error(`Unknown source ${JSON.stringify(source)}. Use one of: ${VIDEO_SOURCES.join(', ')}.`);
  }
  const query = new URLSearchParams({
    utm_source: source,
    utm_medium: 'video',
    utm_campaign: word(request.campaign ?? page, 'campaign'),
    utm_content: word(request.video, 'video name'),
  });
  return `${absolute(path, siteUrl)}?${query}`;
}
