// L8-2: checks the BUILT policy pages. Run `npm run build` first; skipped when dist/ is missing.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STATUS_OPEN } from '../../src/components/status/open';
import { AMOUNTS } from '../../src/components/policy/amounts';
import { deliveryLines, policyDate } from '../../src/components/policy/policy';
import { LEGAL } from '../../src/config/legal.mjs';
import { SITE } from '../../src/config/site.mjs';

const DIST = join(process.cwd(), 'dist');
const PAGES = ['shipping-returns', 'privacy', 'terms', 'contact'];
const built = existsSync(join(DIST, 'index.html'));
const read = (p: string) => readFileSync(join(DIST, p, 'index.html'), 'utf8');
/** The words a customer reads in <main>, without tags. Entities are decoded, so a name with ' or " compares as typed. */
const text = (p: string) =>
  read(p).split(/<main[^>]*>/)[1].split('</main>')[0]
    .replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

const POLICIES = ['shipping-returns', 'privacy', 'terms'];
type Field = Exclude<keyof typeof LEGAL, 'confirmPayee'>;
/** Where each owner fact shows, and the marker that stands there while it is empty. */
const FACTS: [string[], Field, string][] = [
  [PAGES, 'sellerName', '[OWNER: legal name]'],
  [PAGES, 'sellerAddress', '[OWNER: contact address]'],
  [PAGES, 'careEmail', '[OWNER: customer care email]'],
  [PAGES, 'carePhone', '[OWNER: customer care phone]'],
  [PAGES, 'grievanceContact', '[OWNER: who handles complaints: name, phone or email]'],
  [PAGES, 'grievanceTimes', '[OWNER: in how many days you reply to a complaint, and settle it]'],
  [['shipping-returns'], 'deliveryTimes', '[OWNER: in how many days you send an order, and how many days delivery then takes]'],
  [['shipping-returns'], 'notShippedTo', '[OWNER: anywhere you do not ship, for example outside India]'],
  [POLICIES, 'updatedOn', '[OWNER: date you approve this wording, like 2026-12-26]'],
  [['privacy'], 'analytics', '[OWNER: confirm whether site analytics is switched on, and name it]'],
  [['terms'], 'cancelBeforeMaking', '[OWNER: how to cancel before we start making, and whether the refund is full or part]'],
];
const PAYEE_MARKER = "[OWNER: which name the customer's UPI app shows, and the UPI ID]";

describe.skipIf(!built)('built policy pages', () => {
  it('put every legal.mjs field on its own pages and no other', () => {
    expect([...FACTS.map(([, field]) => field), 'confirmPayee'].sort()).toEqual(Object.keys(LEGAL).sort());
    for (const [on, field, marker] of FACTS) {
      const value = String(LEGAL[field]).trim();
      const shown = value ? (field === 'updatedOn' ? policyDate(value) : value) : marker;
      for (const p of PAGES) {
        const t = text(p);
        if (on.includes(p) && (value || SITE.showOwnerMarkers)) expect(t, `${field} on ${p}`).toContain(shown.replace(/\s+/g, ' '));
        else expect(t, `${field} not on ${p}`).not.toContain(marker);
      }
    }
    for (const p of PAGES) {
      const t = text(p);
      expect(t.includes(PAYEE_MARKER), `payee marker on ${p}`).toBe(p === 'terms' && !LEGAL.confirmPayee && SITE.showOwnerMarkers);
      expect(t.includes('received by embox'), `embox line on ${p}`).toBe(p === 'terms' && LEGAL.confirmPayee);
    }
  });

  it('state the delivery charge on the shipping page', () => {
    for (const line of deliveryLines(AMOUNTS)) expect(text('shipping-returns')).toContain(line);
  });

  it('never leave a Seller details heading without a row under it', () => {
    for (const p of PAGES) if (text(p).includes('Seller details')) expect(read(p), p).toContain('<dt');
  });

  it('link to nothing that would answer 404, and name no status page', () => {
    for (const p of PAGES) {
      const hrefs = [...read(p).matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map((m) => m[1]);
      expect(hrefs.length, p).toBeGreaterThan(0);
      for (const h of hrefs) expect(existsSync(join(DIST, h, h.endsWith('/') ? 'index.html' : '')), `${p} -> ${h}`).toBe(true);
      if (!STATUS_OPEN) expect(text(p), p).not.toMatch(/status page|order status/i);
    }
  });

  it('keeps the promises of the old page and drops the festival date', () => {
    let t = text('shipping-returns');
    for (const s of ['within 48 hours of delivery with a photo', 'replace it or refund you in full', '5 to 7 working days']) {
      expect(t, 'a promise to customers changed on the shipping page: a developer has to confirm it').toContain(s);
    }
    // What the shop team typed in legal.mjs may say what it likes about delivery.
    for (const value of Object.values(LEGAL)) if (typeof value === 'string' && value) t = t.split(value.replace(/\s+/g, ' ')).join(' ');
    expect(t).not.toMatch(/Raksha|please order by/i);
  });

  it('terms say how the photos are made (D-107)', () => {
    expect(text('terms')).toMatch(/backgrounds and lighting .* made with AI/);
    expect(text('terms'), 'D-143').toContain('home page can be a scene made with AI, and then it does not show a piece we sell');
  });

  it('privacy says how long backups last (R-57)', () => {
    expect(text('privacy')).toContain('can stay in our weekly backups for up to 8 weeks');
  });

  it('is in the sitemap and the footer', () => {
    const map = readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8');
    for (const p of ['privacy', 'terms']) {
      expect(map).toContain(`/${p}/`);
      expect(read('about').split('class="site-footer')[1]).toContain(`href="/${p}/"`);
    }
  });
});
