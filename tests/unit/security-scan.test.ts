// SEC-REL: rules that one careless line anywhere in src/ would break. Each scan reads every source file.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .map((name) => `src/${name.replaceAll('\\', '/')}`)
  .filter((name) => /\.(astro|tsx?|mjs|js)$/.test(name))
  .map((name) => ({ name, text: readFileSync(name, 'utf8') }));
const having = (what: RegExp) => files.filter((f) => what.test(f.text)).map((f) => f.name);

/** Opening tags of forms. An arrow in an attribute does not end the tag, so the tag is read up to the end of its line at least. */
const formTags = (text: string) => [...text.matchAll(/<form\b[^\n]*(?:\n(?!\s*<)[^\n]*)*/g)].map((m) => m[0]);

describe('every source file', () => {
  it('is read', () => expect(files.length).toBeGreaterThan(80));

  it('R-25: a form sends nothing in the address, also when its script did not load', () => {
    const forms = files.flatMap((f) => formTags(f.text).map((tag) => ({ name: f.name, tag })));
    expect(forms.length).toBeGreaterThan(3);
    expect(forms.filter(({ tag }) => !/\bmethod="post"/.test(tag))).toEqual([]);
    expect(formTags('<form class="a"\n  novalidate>\n  <input method="post">')[0]).not.toContain('post'); // the scan itself
  });

  it('R-34: raw HTML in one place only, the structured data', () => {
    expect(having(/\bset:html\b/)).toEqual(['src/components/Seo.astro']);
    expect(having(/dangerouslySetInnerHTML|\b(?:inner|outer)HTML\b|insertAdjacentHTML|document\.write|\beval\(|new Function\(/)).toEqual([]);
  });

  it('R-40: no picture goes through the image tool of Astro', () => expect(having(/['"]astro:assets['"]|getImage\(/)).toEqual([]));

  it('R-24: pages with somebody\'s own data have a layout without analytics, without referrer and out of the search', () => {
    expect(having(/cloudflareinsights|cfAnalyticsToken/).filter((name) => !name.startsWith('src/config/'))).toEqual(['src/layouts/BaseLayout.astro']);
    const layout = files.find((f) => f.name === 'src/layouts/TransactionalLayout.astro')!.text;
    expect(layout).toContain('<meta name="robots" content="noindex" />');
    expect(layout).toContain('<meta name="referrer" content="no-referrer" />');
    for (const page of ['checkout/CheckoutPage', 'paylink/PayLinkPage', 'status/StatusPage']) {
      const { text } = files.find((f) => f.name === `src/components/${page}.astro`)!;
      expect(text, page).toContain('<TransactionalLayout');
      expect(text, page).not.toMatch(/BaseLayout|StoreLayout/);
    }
  });
});
