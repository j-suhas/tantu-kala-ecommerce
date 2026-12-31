// Checks the BUILT site (L7-1; RCH-3, SEO-4). Run `npm run build` first. CI runs it through
// `npm run check:seo`, after the build; `npm test` runs before the build there and skips it.
// Nothing here hard-codes a product count, name or price: the expected values come from the product data and the pages themselves.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { products } from '../../src/data/products';
import { SITE } from '../../src/config/site.mjs';
import { REQUESTS_OPEN } from '../../src/components/request/open';
import { STATUS_OPEN } from '../../src/components/status/open';
import { payablePrice } from '../../src/lib/pricing';

const DIST = join(process.cwd(), 'dist');
const built = existsSync(join(DIST, 'index.html'));
if (!built) console.warn('built-seo: skipped, dist/ is missing. Run `npm run build` first.');

const read = (file: string) => readFileSync(join(DIST, file), 'utf8');
const htmlFiles = built
  ? readdirSync(DIST, { recursive: true, encoding: 'utf8' })
      .map((f) => f.replace(/\\/g, '/'))
      .filter((f) => f.endsWith('.html'))
  : [];

const decode = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** `content` of every `<meta>` with this property or name (Astro writes double-quoted attributes). */
const metas = (html: string, key: string) =>
  [...html.matchAll(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`, 'g'))].map((m) => decode(m[1]));
const canonicals = (html: string) => [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => decode(m[1]));
const jsonLd = (html: string): any[] =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1]));
const ofType = (html: string, type: string) => jsonLd(html).filter((n) => n['@type'] === type);
const pagePath = (file: string) => `/${file.replace(/index\.html$/, '')}`;
const productFile = (slug: string) => `products/${slug}/index.html`;
/** Card links in page order, each once. A product link outside the grids, such as a promo, does not count. */
const cardPaths = (html: string) => {
  const grids = html.split('data-shop-grid').slice(1).map((part) => part.split('</ul>')[0]).join('');
  return [...new Set([...grids.matchAll(/href="(\/products\/[^"]+\/)"/g)].map((m) => m[1]))];
};

describe.skipIf(!built)('every built page', () => {
  it('has one canonical without a query, and a title, description and image for previews', () => {
    expect(htmlFiles.length).toBeGreaterThan(0);
    for (const f of htmlFiles) {
      const html = read(f);
      const links = canonicals(html);
      expect(links, f).toHaveLength(1);
      expect(links[0], f).toMatch(/^https?:\/\/[^?#]+$/);
      for (const key of ['og:title', 'og:description', 'og:image', 'twitter:title', 'twitter:description', 'twitter:image']) {
        const values = metas(html, key);
        expect(values, `${f} ${key}`).toHaveLength(1);
        expect(values[0].trim(), `${f} ${key}`).not.toBe('');
      }
    }
  });

  it('points at a preview image that was built and measures 1200 x 630', async () => {
    const images = new Set(htmlFiles.map((f) => new URL(metas(read(f), 'og:image')[0]).pathname));
    for (const p of images) {
      const file = join(DIST, p);
      expect(existsSync(file), `${p} is missing (run npm run optimize)`).toBe(true);
      const { width, height } = await sharp(file).metadata();
      expect([width, height], p).toEqual([1200, 630]);
    }
  });

  it('never describes the same thing twice', () => {
    for (const f of htmlFiles) {
      const types = jsonLd(read(f)).map((n) => n['@type']);
      expect(new Set(types).size, `${f}: ${types}`).toBe(types.length);
    }
  });

  it('claims no rating, review, shipping or return data', () => {
    for (const f of htmlFiles) {
      expect(JSON.stringify(jsonLd(read(f))), f).not.toMatch(/aggregateRating|"review"|shippingDetails|ReturnPolicy|deliveryTime/i);
    }
  });
});

describe.skipIf(!built)('sitemap', () => {
  it('the bag page is noindex, so it stays out', () => {
    expect(metas(read('cart/index.html'), 'robots')).toEqual(['noindex']);
  });

  it('lists exactly the indexable built pages', () => {
    const listed = readdirSync(DIST)
      .filter((f) => /^sitemap-\d+\.xml$/.test(f))
      .flatMap((f) => [...read(f).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]));
    const indexable = htmlFiles
      .filter((f) => f !== '404.html' && !metas(read(f), 'robots').some((v) => /noindex|none/i.test(v)))
      .map((f) => canonicals(read(f))[0]);
    expect([...listed].sort()).toEqual([...indexable].sort());
  });
});

describe.skipIf(!built)('product pages', () => {
  it('show one price in the preview tags, the structured data, the page and the cart button', () => {
    expect(products.length).toBeGreaterThan(0);
    for (const p of products) {
      const html = read(productFile(p.slug));
      const price = payablePrice(p);
      const [ld] = ofType(html, 'Product');
      expect(new URL(metas(html, 'og:image')[0]).pathname, p.slug).toBe(`/og/${p.slug}.jpg`);
      expect(metas(html, 'og:type'), p.slug).toEqual(['product']);

      if (price > 0) {
        expect(ld.name, p.slug).toBe(p.name);
        expect(ld.image, p.slug).toBe(metas(html, 'og:image')[0]);
        const shown = `₹${price.toLocaleString('en-IN')}`;
        for (const ns of ['og', 'product']) {
          expect(metas(html, `${ns}:price:amount`), p.slug).toEqual([String(price)]);
          expect(metas(html, `${ns}:price:currency`), p.slug).toEqual(['INR']);
        }
        expect(metas(html, 'og:description')[0].startsWith(`${shown}. `), p.slug).toBe(true);
        expect(metas(html, 'twitter:description')[0], p.slug).toBe(metas(html, 'og:description')[0]);
        expect(ld.offers.price, p.slug).toBe(price);
        expect(ld.offers.priceCurrency, p.slug).toBe('INR');
        expect(html, p.slug).toMatch(new RegExp(`class="now"[^>]*>${shown}<`));
      } else {
        expect(html, p.slug).not.toMatch(/(?:og|product):price:/);
        expect(ld, p.slug).toBeUndefined();
      }
    }
  });

  it('give the availability that matches the stock state on the page', () => {
    for (const p of products) {
      const html = read(productFile(p.slug));
      const [ld] = ofType(html, 'Product');
      const soldOut = p.status === 'sold_out';
      expect(html.includes('class="add-to-cart') || /class="[^"]*\badd-to-cart\b/.test(html), p.slug).toBe(!soldOut);
      if (ld) {
        expect(ld.offers.availability, p.slug).toBe(`https://schema.org/${soldOut ? 'OutOfStock' : 'InStock'}`);
      }
    }
  });

  it('carry a breadcrumb that ends at the page', () => {
    for (const p of products) {
      const html = read(productFile(p.slug));
      const [crumbs] = ofType(html, 'BreadcrumbList');
      expect(crumbs.itemListElement.at(-1).item, p.slug).toBe(canonicals(html)[0]);
    }
  });
});

describe.skipIf(!built)('home and landing pages', () => {
  it('describe the organisation on the home page', () => {
    const [org] = ofType(read('index.html'), 'Organization');
    expect(org.url).toBe(canonicals(read('index.html'))[0]);
    expect(org.name).toBe(SITE.name);
  });

  it('list the same pieces in ItemList as the page shows, in order', () => {
    const landing = htmlFiles.filter((f) => /^(shop|occasions)\//.test(f));
    expect(landing.length).toBeGreaterThan(0);
    for (const f of landing) {
      const html = read(f);
      const lists = ofType(html, 'ItemList');
      const listed = lists.flatMap((l) => l.itemListElement.map((i: any) => new URL(i.url).pathname));
      expect(listed, f).toEqual(cardPaths(html));
      expect(lists, f).toHaveLength(cardPaths(html).length ? 1 : 0);
    }
  });

  it('give type and occasion pages a breadcrumb that ends at the page', () => {
    const pages = htmlFiles.filter((f) => /^(shop|shop\/[^/]+|occasions\/[^/]+)\/index\.html$/.test(f));
    expect(pages.length).toBeGreaterThan(0);
    for (const f of pages) {
      const html = read(f);
      const [crumbs] = ofType(html, 'BreadcrumbList');
      expect(crumbs, `${pagePath(f)} has no breadcrumb`).toBeDefined();
      expect(crumbs.itemListElement.at(-1).item, f).toBe(canonicals(html)[0]);
    }
  });
});

describe.skipIf(!built)('the order status page (L5-1)', () => {
  // Words that only its page, links, script and style hold.
  const marks = /order-status\/|status-form|os-page|os-steps|We could not find that order/;
  const found = built
    ? readdirSync(DIST, { recursive: true, encoding: 'utf8' }).map((f) => f.replace(/\\/g, '/')).filter((f) => marks.test(f) || (/\.(?:html|js|css|xml|json|txt)$|_(?:headers|redirects)$/.test(f) && marks.test(read(f))))
    : [];

  it(STATUS_OPEN ? 'is open: its page, script and style are there' : 'is closed: nothing of it is in the build', () => {
    if (!STATUS_OPEN) return expect(found).toEqual([]);
    expect(found).toContain('order-status/index.html');
    expect(found.some((f) => f.endsWith('.js'))).toBe(true);
    const html = read('order-status/index.html');
    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).toContain('<meta name="referrer" content="no-referrer"');
    expect(html).not.toContain('cloudflareinsights');
    expect(read('sitemap-0.xml')).not.toContain('/order-status/');
    expect(read('privacy/index.html')).toContain('When you check an order here');
    expect(read('index.html')).toContain('href="/order-status/"');
  });
});

describe.skipIf(!built)('the custom and bulk request forms (L4-1, L4-2)', () => {
  // The words that only its page, links, script, style and privacy lines hold.
  const marks = /custom-order|bulk-order|tk_request_v1|tk_bulk_v1|request-form|\.rq-|rq-page|For a (?:custom|bulk) request:/;
  const found = built
    ? readdirSync(DIST, { recursive: true, encoding: 'utf8' }).map((f) => f.replace(/\\/g, '/')).filter((f) => marks.test(f) || (/\.(?:html|js|css|xml|json|txt)$|_(?:headers|redirects)$/.test(f) && marks.test(read(f))))
    : [];

  it(REQUESTS_OPEN ? 'is open: its page, script and privacy lines are there' : 'is closed: nothing of it is in the build', () => {
    if (!REQUESTS_OPEN) return expect(found).toEqual([]);
    expect(found).toEqual(expect.arrayContaining(['custom-order/index.html', 'bulk-order/index.html', 'privacy/index.html']));
    expect(found.some((f) => f.endsWith('.js'))).toBe(true);
  });
});

describe.skipIf(!built)('a festival or type page without pieces', () => {
  const pages = htmlFiles.filter((f) => /^(?:occasions|shop)\/[^/]+\/index\.html$/.test(f));
  it('is noindex, and only then', () => {
    expect(pages.length).toBeGreaterThan(5);
    for (const file of pages) expect([file, metas(read(file), 'robots')]).toEqual([file, cardPaths(read(file)).length ? [] : ['noindex']]);
  });
});

describe.skipIf(!built)('the photos of the cards (NFR-1)', () => {
  it('are small copies, there for every card', () => {
    const cards = new Set(htmlFiles.flatMap((f) => [...read(f).matchAll(/srcset="(\/images\/cards\/[^"]+)"/g)].map((m) => decode(m[1]))));
    expect(cards.size).toBe(new Set(products.map((p) => p.image)).size);
    for (const card of cards) expect(readFileSync(join(DIST, decodeURI(card))).length, card).toBeLessThan(90_000);
  });
});
