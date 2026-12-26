// L6-1 part B: what the built site holds of the payment link page. Needs `npm run build` first.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAYLINK_OPEN } from '../../src/components/paylink/open';

const DIST = join(process.cwd(), 'dist');
const read = (f: string) => readFileSync(join(DIST, f), 'utf8');

describe.skipIf(!existsSync(join(DIST, 'index.html')))('the payment link page', () => {
  // Words that only its page, script and style hold. The rule for /pay/ in _headers may stand there already.
  const marks = /pl-page|pl-again|paylink|Opening your payment link|#ref=/;
  it(PAYLINK_OPEN ? 'is open: out of search engines, no referrer, counts nobody' : 'is closed: nothing of it is in the build', () => {
    const files = readdirSync(DIST, { recursive: true, encoding: 'utf8' }).map((f) => f.replace(/\\/g, '/'));
    const found = files.filter((f) => /^pay\//.test(f) || (/\.(?:html|js|css|xml|json|txt)$/.test(f) && marks.test(read(f))));
    if (!PAYLINK_OPEN) return expect(found).toEqual([]);
    const html = read('pay/index.html');
    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).toContain('<meta name="referrer" content="no-referrer"');
    expect(html).not.toContain('cloudflareinsights');
    expect(html).not.toMatch(/upi:|₹/);
    expect(read('sitemap-0.xml')).not.toContain('/pay/');
    expect(read('_headers')).toMatch(/\/pay\/\*\n {2}! Referrer-Policy\n {2}Referrer-Policy: no-referrer/);
    expect(read('privacy/index.html')).toContain('When you open a payment link from us');
  });
});
