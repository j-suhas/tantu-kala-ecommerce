// L8-2: checks the BUILT policy pages. Run `npm run build` first; skipped when dist/ is missing.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEGAL } from '../../src/config/legal.mjs';
import { SITE } from '../../src/config/site.mjs';

const DIST = join(process.cwd(), 'dist');
const PAGES = ['shipping-returns', 'privacy', 'terms', 'contact'];
const built = existsSync(join(DIST, 'index.html'));
const read = (p: string) => readFileSync(join(DIST, p, 'index.html'), 'utf8');
/** The words a customer reads in <main>, without tags. */
const text = (p: string) =>
  read(p).split(/<main[^>]*>/)[1].split('</main>')[0]
    .replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

describe.skipIf(!built)('built policy pages', () => {
  it('link to nothing that would answer 404, and name no status page', () => {
    for (const p of PAGES) {
      const hrefs = [...read(p).matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map((m) => m[1]);
      expect(hrefs.length, p).toBeGreaterThan(0);
      for (const h of hrefs) expect(existsSync(join(DIST, h, h.endsWith('/') ? 'index.html' : '')), `${p} -> ${h}`).toBe(true);
      expect(text(p), p).not.toMatch(/status page|order status/i);
    }
  });

  it('show the seller block on all four pages', () => {
    for (const p of PAGES) {
      const t = text(p);
      if (LEGAL.sellerName) expect(t, p).toContain(LEGAL.sellerName);
      else if (SITE.showOwnerMarkers) expect(t, p).toContain('[OWNER: legal name]');
    }
  });

  it('keeps the promises of the old page and drops the festival date', () => {
    const t = text('shipping-returns');
    for (const s of ['within 48 hours of delivery with a photo', 'replace it or refund you in full', '5 to 7 working days', 'within 2 working days', '5 to 9 days']) {
      expect(t).toContain(s);
    }
    expect(t).not.toMatch(/Raksha|please order by/i);
  });

  it('terms say how the photos are made (D-107)', () => {
    expect(text('terms')).toMatch(/backgrounds and lighting .* made with AI/);
  });

  it('privacy says how long backups last (R-57)', () => {
    expect(text('privacy')).toContain('can stay in our weekly backups for up to 8 weeks');
  });

  it('names embox as the receiver only once the payee is confirmed', () => {
    expect(/received by embox/.test(text('terms'))).toBe(LEGAL.confirmPayee);
  });

  it('is in the sitemap and the footer', () => {
    const map = readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8');
    for (const p of ['privacy', 'terms']) {
      expect(map).toContain(`/${p}/`);
      expect(read('about').split('class="site-footer')[1]).toContain(`href="/${p}/"`);
    }
  });
});
