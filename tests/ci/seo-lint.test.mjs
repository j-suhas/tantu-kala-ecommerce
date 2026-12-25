// SEO lint (SEO-C): fixture sites are built in a temp directory per test and removed after.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { lintSite, parsePage } from '../../scripts/ci/seo-lint.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'ci', 'seo-lint.mjs');
const ORIGIN = 'https://shop.example';

/** One HTML page. Every part can be replaced; `canonical: null` leaves it out. */
function page(o = {}) {
  const path = o.path ?? '/';
  const title = o.title === undefined ? `Title of ${path}` : o.title;
  const description = o.description === undefined ? `Description of ${path}` : o.description;
  const canonical = o.canonical === undefined ? `${ORIGIN}${path}` : o.canonical;
  const h1 = o.h1 === undefined ? '<h1>Heading</h1>' : o.h1;
  return [
    '<!doctype html><html lang="en"><head>',
    title === null ? '' : `<title>${title}</title>`,
    description === null ? '' : `<meta name="description" content="${description}">`,
    canonical === null ? '' : `<link rel="canonical" href="${canonical}">`,
    o.head ?? '',
    '</head><body>',
    h1,
    o.body ?? '',
    '</body></html>',
  ].join('\n');
}

const SITEMAP = (paths) =>
  `<?xml version="1.0"?><urlset>${paths.map((p) => `<url><loc>${ORIGIN}${p}</loc></url>`).join('')}</urlset>`;

/** A clean three-page site (home, about, 404) with a sitemap; `extra` adds or replaces files. */
function cleanSite(extra = {}) {
  return {
    'index.html': page({ path: '/', body: '<a href="/about/">About</a>' }),
    'about/index.html': page({ path: '/about/' }),
    '404.html': page({ path: '/404.html', title: 'Not found', description: null, canonical: null, h1: '' }),
    'sitemap-0.xml': SITEMAP(['/', '/about/']),
    ...extra,
  };
}

const made = [];
function makeSite(files) {
  const dir = mkdtempSync(join(tmpdir(), 'seo-lint-'));
  made.push(dir);
  for (const [rel, text] of Object.entries(files)) {
    const full = join(dir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return dir;
}
afterEach(() => {
  while (made.length) rmSync(made.pop(), { recursive: true, force: true });
});

const lint = (files, opts = {}) => lintSite(makeSite(files), opts);
const find = (res, rule, level, file) =>
  res.findings.filter((f) => f.rule === rule && (!level || f.level === level) && (!file || f.file === file));

describe('clean site', () => {
  it('has no findings and counts only indexable pages', () => {
    const res = lint(cleanSite());
    expect(res.findings).toEqual([]);
    expect(res.pages).toBe(2);
  });
});

describe('parsePage: real-world markup', () => {
  it('reads attributes in any order, with single, double or no quotes, and upper-case tags', () => {
    const p = parsePage(
      `<HTML><HEAD><TITLE> Mixed  Case </TITLE>` +
        `<META CONTENT='Single quoted' NAME="description">` +
        `<LINK HREF=https://shop.example/x/ REL=canonical></HEAD><BODY><H1>Hi</H1></BODY></HTML>`,
    );
    expect(p.title).toBe('Mixed Case');
    expect(p.descriptions).toEqual(['Single quoted']);
    expect(p.canonicals).toEqual(['https://shop.example/x/']);
    expect(p.h1Count).toBe(1);
  });

  it('reads a tag that is broken over several lines', () => {
    const p = parsePage('<img\n  src="a.png"\n  alt="A photo"\n>\n<a\n href="/x/"\n>x</a>');
    expect(p.imgs).toEqual([{ alt: 'A photo', hidden: false }]);
    expect(p.links).toEqual(['/x/']);
  });

  it('reads <img> self-closed or not, and a ">" inside a quoted value', () => {
    const p = parsePage('<img src="a.png" alt="a > b"><img src="b.png" alt="two"/><img alt="three" />');
    expect(p.imgs.map((i) => i.alt)).toEqual(['a > b', 'two', 'three']);
  });

  it('does not take data-alt, or a tag that only starts with the same letters, for the real thing', () => {
    const p = parsePage('<img src="a.png" data-alt="x"><imgx alt="no"><h10>x</h10><header></header>');
    expect(p.imgs).toEqual([{ alt: null, hidden: false }]);
    expect(p.h1Count).toBe(0);
  });

  it('does not count tags inside comments, script or style blocks', () => {
    const p = parsePage(
      '<h1>One</h1><!-- <h1>two</h1><img src="x.png"><a href="/gone/">x</a> -->' +
        '<script>document.write("<h1>three</h1><a href=\\"/gone2/\\">")</script>' +
        '<STYLE>h1::before{content:"<h1>"}</STYLE>' +
        '<script type="module">const s = "<!--";</script><h1>Two</h1>',
    );
    expect(p.h1Count).toBe(2);
    expect(p.imgs).toEqual([]);
    expect(p.links).toEqual([]);
  });

  it('keeps JSON-LD blocks (any case, any attribute order) and drops other scripts', () => {
    const p = parsePage(
      `<script defer src="/a.js"></script>` +
        `<SCRIPT data-x="1" TYPE='application/ld+json'>{"@context":"https://schema.org","@type":"Thing"}</SCRIPT>`,
    );
    expect(p.jsonld).toEqual(['{"@context":"https://schema.org","@type":"Thing"}']);
  });

  it('survives an unterminated comment, script and tag', () => {
    expect(() => parsePage('<h1>a</h1><!-- never closed <h1>b</h1>')).not.toThrow();
    expect(parsePage('<h1>a</h1><script>never closed <h1>b</h1>').h1Count).toBe(1);
    expect(() => parsePage('<a href="/x/ never closed')).not.toThrow();
  });

  it('reads noindex from the robots meta only', () => {
    expect(parsePage('<meta name="robots" content="NoIndex, follow">').noindex).toBe(true);
    expect(parsePage('<meta name="robots" content="index, follow">').noindex).toBe(false);
    expect(parsePage('<meta name="description" content="we say noindex here">').noindex).toBe(false);
  });

  it('ignores a title or canonical that sits in the body (an SVG title)', () => {
    const p = parsePage('<head></head><body><svg><title>Icon</title></svg><link rel="canonical" href="/x/"></body>');
    expect(p.title).toBe(null);
    expect(p.canonicals).toEqual([]);
  });

  it('decodes the common entities in values', () => {
    const p = parsePage('<title>Tea &amp; Co</title><a href="/s/?a=1&amp;b=2">x</a>');
    expect(p.title).toBe('Tea & Co');
    expect(p.links).toEqual(['/s/?a=1&b=2']);
  });

  it('is fast on a long, hostile page', () => {
    const t0 = Date.now();
    parsePage('<a href="' + 'x'.repeat(200000) + '<a '.repeat(20000));
    parsePage('<!--'.repeat(50000) + '<script'.repeat(50000));
    expect(Date.now() - t0).toBeLessThan(3000);
  });
});

describe('check 1: title', () => {
  it('passes with a title', () => expect(find(lint(cleanSite()), 'title')).toEqual([]));
  it('errors on a missing title', () => {
    const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', title: null }) }));
    expect(find(res, 'title', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on an empty title', () => {
    const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', title: '  ' }) }));
    expect(find(res, 'title', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on a duplicate title, on every page that shares it', () => {
    const res = lint(
      cleanSite({ 'index.html': page({ path: '/', title: 'Same' }), 'about/index.html': page({ path: '/about/', title: 'Same' }) }),
    );
    expect(find(res, 'title', 'ERROR').map((f) => f.file).sort()).toEqual(['about/index.html', 'index.html']);
  });
  it('warns over 60 characters, not at 60', () => {
    const ok = lint(cleanSite({ 'about/index.html': page({ path: '/about/', title: 'a'.repeat(60) }) }));
    expect(find(ok, 'title')).toEqual([]);
    const long = lint(cleanSite({ 'about/index.html': page({ path: '/about/', title: 'a'.repeat(61) }) }));
    expect(find(long, 'title', 'WARN', 'about/index.html')).toHaveLength(1);
    expect(find(long, 'title', 'WARN')[0].detail).toContain('61');
  });
});

describe('check 2: description', () => {
  it('passes with a description', () => expect(find(lint(cleanSite()), 'description')).toEqual([]));
  it('errors on missing and on empty', () => {
    const none = lint(cleanSite({ 'about/index.html': page({ path: '/about/', description: null }) }));
    expect(find(none, 'description', 'ERROR', 'about/index.html')).toHaveLength(1);
    const empty = lint(cleanSite({ 'about/index.html': page({ path: '/about/', description: '' }) }));
    expect(find(empty, 'description', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on a duplicate', () => {
    const res = lint(
      cleanSite({
        'index.html': page({ path: '/', description: 'Same' }),
        'about/index.html': page({ path: '/about/', description: 'Same' }),
      }),
    );
    expect(find(res, 'description', 'ERROR')).toHaveLength(2);
  });
  it('warns over 155 characters, not at 155', () => {
    const ok = lint(cleanSite({ 'about/index.html': page({ path: '/about/', description: 'a'.repeat(155) }) }));
    expect(find(ok, 'description')).toEqual([]);
    const long = lint(cleanSite({ 'about/index.html': page({ path: '/about/', description: 'a'.repeat(156) }) }));
    expect(find(long, 'description', 'WARN', 'about/index.html')).toHaveLength(1);
  });
});

describe('check 3: h1', () => {
  it('passes with exactly one', () => expect(find(lint(cleanSite()), 'h1')).toEqual([]));
  it('errors on none', () => {
    const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', h1: '' }) }));
    expect(find(res, 'h1', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on two', () => {
    const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', h1: '<h1>a</h1><H1 class="x">b</H1>' }) }));
    expect(find(res, 'h1', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('does not count an h1 in a comment or a script as a second one', () => {
    const res = lint(
      cleanSite({ 'about/index.html': page({ path: '/about/', body: '<!-- <h1>old</h1> --><script>var x="<h1>"</script>' }) }),
    );
    expect(find(res, 'h1')).toEqual([]);
  });
});

describe('check 4: canonical', () => {
  it('passes with the page own https URL', () => expect(find(lint(cleanSite()), 'canonical')).toEqual([]));
  it('errors when missing', () => {
    const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', canonical: null }) }));
    expect(find(res, 'canonical', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on two canonicals', () => {
    const res = lint(
      cleanSite({ 'about/index.html': page({ path: '/about/', head: `<link rel="canonical" href="${ORIGIN}/about/">` }) }),
    );
    expect(find(res, 'canonical', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on a relative URL and on http', () => {
    const rel = lint(cleanSite({ 'about/index.html': page({ path: '/about/', canonical: '/about/' }) }));
    expect(find(rel, 'canonical', 'ERROR', 'about/index.html')).toHaveLength(1);
    const http = lint(cleanSite({ 'about/index.html': page({ path: '/about/', canonical: 'http://shop.example/about/' }) }));
    expect(find(http, 'canonical', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on another origin', () => {
    const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', canonical: 'https://other.example/about/' }) }));
    expect(find(res, 'canonical', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors when the path is not the page own path', () => {
    const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', canonical: `${ORIGIN}/other/` }) }));
    expect(find(res, 'canonical', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on a localhost canonical, accepts it only with allowLocal', () => {
    const local = 'http://localhost:4321';
    const files = cleanSite({
      'index.html': page({ path: '/', canonical: `${local}/` }),
      'about/index.html': page({ path: '/about/', canonical: `${local}/about/` }),
    });
    expect(find(lint(files), 'canonical', 'ERROR').length).toBeGreaterThan(0);
    expect(find(lint(files, { allowLocal: true }), 'canonical')).toEqual([]);
  });
  it('maps a/b.html to /a/b and the home page to /', () => {
    const res = lint(cleanSite({ 'x.html': page({ path: '/x', canonical: `${ORIGIN}/x` }), 'sitemap-0.xml': SITEMAP(['/', '/about/', '/x']) }));
    expect(find(res, 'canonical')).toEqual([]);
  });
});

describe('check 5: img-alt', () => {
  const withBody = (body) => lint(cleanSite({ 'about/index.html': page({ path: '/about/', body }) }));
  it('passes with alt text', () => expect(find(withBody('<img src="a.png" alt="A red rakhi">'), 'img-alt')).toEqual([]));
  it('errors when alt is missing', () => {
    expect(find(withBody('<img src="a.png">'), 'img-alt', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('warns on an empty alt', () => {
    expect(find(withBody('<img src="a.png" alt="">'), 'img-alt', 'WARN', 'about/index.html')).toHaveLength(1);
  });
  it('accepts an empty alt on a decorative image', () => {
    expect(find(withBody('<img src="a.png" alt="" aria-hidden="true">'), 'img-alt')).toEqual([]);
    expect(find(withBody('<img src="a.png" alt="" role="presentation">'), 'img-alt')).toEqual([]);
  });
  it('still errors on a missing alt with aria-hidden (alt must exist)', () => {
    expect(find(withBody('<img src="a.png" aria-hidden="true">'), 'img-alt', 'ERROR')).toHaveLength(1);
  });
});

describe('check 6: links', () => {
  const withBody = (body, extra = {}, opts = {}) =>
    lint(cleanSite({ 'about/index.html': page({ path: '/about/', body }), ...extra }), opts);
  it('passes for links to built pages, files and the home page', () => {
    const res = withBody(
      '<a href="/">h</a><a href="/about/">a</a><a href="/about">a</a><a href="/img/x.png">i</a><a href="../">up</a>' +
        `<a href="${ORIGIN}/about/?q=1#top">full</a>`,
      { 'img/x.png': 'x' },
    );
    expect(find(res, 'links')).toEqual([]);
  });
  it('resolves <path>.html and relative links', () => {
    const res = withBody('<a href="/legal">l</a><a href="../legal.html">l2</a>', { 'legal.html': page({ path: '/legal', canonical: `${ORIGIN}/legal` }), 'sitemap-0.xml': SITEMAP(['/', '/about/', '/legal']) });
    expect(find(res, 'links')).toEqual([]);
  });
  it('errors on a link to nothing and names the target, not the page text', () => {
    const res = withBody('<a href="/nope/?x=1#y">Secret link text</a>');
    const f = find(res, 'links', 'ERROR', 'about/index.html');
    expect(f).toHaveLength(1);
    expect(f[0].detail).toContain('/nope/');
    expect(f[0].detail).not.toContain('Secret');
  });
  it('errors on a broken link to the own origin, even with a different case of scheme', () => {
    expect(find(withBody(`<a href="${ORIGIN}/gone/">x</a>`), 'links', 'ERROR')).toHaveLength(1);
  });
  it('reports each broken target once per page', () => {
    expect(find(withBody('<a href="/nope/">a</a><a href="/nope/">b</a>'), 'links')).toHaveLength(1);
  });
  it('counts the redirects that the built site holds', () => {
    const files = { ...cleanSite(), 'index.html': page({ path: '/', body: '<a href="/about/">About</a><a href="/old/">o</a>' }) };
    expect(find(lint(files), 'links')).toHaveLength(1);
    expect(find(lint({ ...files, _redirects: '# note\n/old/ /about/ 301\n' }), 'links')).toEqual([]);
  });

  it('accepts the from of a redirect', () => {
    const redirects = [{ from: '/old/', to: '/about/', status: 301 }];
    expect(find(withBody('<a href="/old/">o</a>', {}, { redirects }), 'links')).toEqual([]);
    expect(find(withBody('<a href="/old/">o</a>'), 'links', 'ERROR')).toHaveLength(1);
  });
  it('ignores mailto, tel, fragments, other origins and other schemes', () => {
    const body =
      `<a href="mailto:${['a', 'b.example'].join('@')}">m</a><a href="tel:000">t</a><a href="#top">h</a><a href="https://elsewhere.example/x">e</a>` +
      '<a href="//cdn.example/x">c</a><a href="whatsapp://send">w</a><a href="">empty</a>';
    expect(find(withBody(body), 'links')).toEqual([]);
    expect(find(withBody(body), 'js-link')).toEqual([]);
  });
  it('reports a javascript: link as js-link', () => {
    const res = withBody('<a href="javascript:void(0)">x</a>');
    expect(find(res, 'js-link', 'ERROR', 'about/index.html')).toHaveLength(1);
    expect(find(res, 'links')).toEqual([]);
  });
  it('checks links on a noindex page too (visitors still open it), but not in the 404 page', () => {
    const res = lint(
      cleanSite({
        'cart/index.html': page({ path: '/cart/', head: '<meta name="robots" content="noindex">', body: '<a href="/nope/">x</a>' }),
        '404.html': page({ path: '/404.html', title: 'Nf', description: null, canonical: null, h1: '', body: '<a href="/nope2/">x</a>' }),
      }),
    );
    expect(find(res, 'links').map((f) => f.file)).toEqual(['cart/index.html']);
  });
  it('errors on a broken link written with an upper-case scheme and host', () => {
    expect(find(withBody('<a href="HTTPS://SHOP.EXAMPLE/gone/">x</a>'), 'links', 'ERROR')).toHaveLength(1);
  });
  it('prints a hostile link target encoded and cut short, on one line', () => {
    const res = withBody(`<a href="/a%0Ab${'x'.repeat(500)}/">x</a>`);
    const detail = find(res, 'links', 'ERROR')[0].detail;
    expect(detail).not.toMatch(/[\r\n]/);
    expect(detail.length).toBeLessThan(200);
  });
});

describe('after the first review: what counts on a noindex page, canonicals with a query, robots variants', () => {
  const cartHead = '<meta name="robots" content="noindex">';
  it('still reports a missing alt, a javascript: link and a bad JSON-LD block on a noindex page', () => {
    const body = '<img src="a.png"><a href="javascript:void(0)">x</a><script type="application/ld+json">{bad</script>';
    const res = lint(cleanSite({ 'cart/index.html': page({ path: '/cart/', head: cartHead, body }), 'sitemap-0.xml': SITEMAP(['/', '/about/']) }));
    for (const rule of ['img-alt', 'js-link', 'jsonld']) expect(find(res, rule, 'ERROR', 'cart/index.html')).toHaveLength(1);
  });
  it('does not ask a noindex page for a title, description, H1 or canonical', () => {
    const res = lint(cleanSite({ 'cart/index.html': page({ path: '/cart/', head: cartHead, title: null, description: null, canonical: null, h1: '' }) }));
    expect(res.findings).toEqual([]);
  });
  it('errors on a canonical with a query or a fragment', () => {
    for (const bad of [`${ORIGIN}/about/?utm=1`, `${ORIGIN}/about/#top`]) {
      const res = lint(cleanSite({ 'about/index.html': page({ path: '/about/', canonical: bad }) }));
      expect(find(res, 'canonical', 'ERROR', 'about/index.html').map((f) => f.detail)).toEqual(['has a query or a fragment']);
    }
  });
  it('reads content="none" and a googlebot meta as noindex', () => {
    expect(parsePage('<meta name="robots" content="none">').noindex).toBe(true);
    expect(parsePage('<meta name="googlebot" content="noindex, nofollow">').noindex).toBe(true);
    expect(parsePage('<meta name="robots" content="index, follow">').noindex).toBe(false);
  });
  it('treats role="none" like role="presentation" for an empty alt', () => {
    const files = cleanSite({ 'about/index.html': page({ path: '/about/', body: '<img src="a.png" alt="" role="none">' }) });
    expect(find(lint(files), 'img-alt')).toEqual([]);
  });
  it('reads a sitemap entry with a very long run of white space in linear time', () => {
    const big = `<urlset><url><loc>${' '.repeat(300000)}${ORIGIN}/</loc></url><url><loc>${ORIGIN}/about/</loc></url></urlset>`;
    const t0 = Date.now();
    const res = lint(cleanSite({ 'sitemap-0.xml': big }));
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(find(res, 'sitemap')).toEqual([]);
  });
});

describe('check 7: sitemap', () => {
  it('passes when every indexable page is listed', () => expect(find(lint(cleanSite()), 'sitemap')).toEqual([]));
  it('errors on an indexable page that is not listed', () => {
    const res = lint(cleanSite({ 'sitemap-0.xml': SITEMAP(['/']) }));
    expect(find(res, 'sitemap', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('warns once when there is no sitemap, and errors with strict', () => {
    const files = cleanSite();
    delete files['sitemap-0.xml'];
    const res = lint(files);
    expect(find(res, 'sitemap', 'WARN')).toHaveLength(1);
    expect(find(res, 'sitemap')[0].detail).toContain('L7-1');
    expect(find(lint(files, { strict: true }), 'sitemap', 'ERROR')).toHaveLength(1);
  });
  it('follows a sitemap index to the files it lists', () => {
    const files = cleanSite({
      'sitemap-index.xml': `<sitemapindex><sitemap><loc>${ORIGIN}/sitemap-0.xml</loc></sitemap></sitemapindex>`,
    });
    expect(find(lint(files), 'sitemap')).toEqual([]);
    files['sitemap-0.xml'] = SITEMAP(['/']);
    expect(find(lint(files), 'sitemap', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('reads sitemap.xml too, and a listed path without the trailing slash', () => {
    const files = cleanSite();
    delete files['sitemap-0.xml'];
    files['sitemap.xml'] = SITEMAP(['/', '/about']);
    expect(find(lint(files), 'sitemap')).toEqual([]);
  });
});

describe('check 9: noindex-listed (and check 7, second half)', () => {
  const cart = page({ path: '/cart/', head: '<meta name="robots" content="noindex">' });
  it('passes when a noindex page is not in the sitemap, and does not need to be', () => {
    const res = lint(cleanSite({ 'cart/index.html': cart }));
    expect(res.findings).toEqual([]);
    expect(res.pages).toBe(2);
  });
  it('errors when a noindex page is in the sitemap', () => {
    const res = lint(cleanSite({ 'cart/index.html': cart, 'sitemap-0.xml': SITEMAP(['/', '/about/', '/cart/']) }));
    expect(find(res, 'noindex-listed', 'ERROR', 'cart/index.html')).toHaveLength(1);
  });
  it('skips the page-level checks on a noindex page', () => {
    const res = lint(cleanSite({ 'cart/index.html': '<html><head><meta name="robots" content="noindex"></head></html>' }));
    expect(res.findings).toEqual([]);
  });
});

describe('check 8: jsonld', () => {
  const withLd = (json, attrs = 'type="application/ld+json"') =>
    lint(cleanSite({ 'about/index.html': page({ path: '/about/', body: `<script ${attrs}>${json}</script>` }) }));
  it('passes a valid block, an array of blocks and a @graph', () => {
    expect(find(withLd('{"@context":"https://schema.org","@type":"Organization"}'), 'jsonld')).toEqual([]);
    expect(find(withLd('[{"@context":"https://schema.org","@type":"Thing"}]'), 'jsonld')).toEqual([]);
    expect(find(withLd('{"@context":"https://schema.org","@graph":[{"@type":"Thing"}]}'), 'jsonld')).toEqual([]);
  });
  it('errors on invalid JSON', () => {
    expect(find(withLd('{"@context": '), 'jsonld', 'ERROR', 'about/index.html')).toHaveLength(1);
  });
  it('errors on a missing @context or @type', () => {
    expect(find(withLd('{"@type":"Thing"}'), 'jsonld', 'ERROR')).toHaveLength(1);
    expect(find(withLd('{"@context":"https://schema.org"}'), 'jsonld', 'ERROR')).toHaveLength(1);
    expect(find(withLd('"text"'), 'jsonld', 'ERROR')).toHaveLength(1);
  });
  it('errors on a @graph node without @type', () => {
    expect(find(withLd('{"@context":"https://schema.org","@graph":[{"name":"x"}]}'), 'jsonld', 'ERROR')).toHaveLength(1);
  });
  it('does not read other scripts', () => {
    expect(find(withLd('not json', 'type="module"'), 'jsonld')).toEqual([]);
  });
});

describe('pages and strict', () => {
  it('skips 404.html and ignores non-HTML files', () => {
    const res = lint(cleanSite({ 'robots.txt': 'x', 'img/a.png': 'x' }));
    expect(res.findings).toEqual([]);
    expect(res.pages).toBe(2);
  });
  it('turns every warn into an error with strict', () => {
    const files = cleanSite({ 'about/index.html': page({ path: '/about/', title: 'a'.repeat(70) }) });
    expect(find(lint(files), 'title', 'WARN')).toHaveLength(1);
    const strict = lint(files, { strict: true });
    expect(find(strict, 'title', 'ERROR')).toHaveLength(1);
    expect(strict.findings.some((f) => f.level === 'WARN')).toBe(false);
  });
});

describe('command line (child process)', () => {
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

  it('exits 0 on a clean site and prints a one-line summary', () => {
    const r = run('--dir', makeSite(cleanSite()));
    expect(r.status).toBe(0);
    expect(r.stdout.trim().split('\n')).toHaveLength(1);
    expect(r.stdout).toMatch(/2 pages, 0 errors, 0 warnings/);
  });
  it('exits 0 with only warnings, one line per finding then the summary', () => {
    const files = cleanSite();
    delete files['sitemap-0.xml'];
    const r = run('--dir', makeSite(files));
    expect(r.status).toBe(0);
    const lines = r.stdout.trim().split('\n');
    expect(lines[0]).toMatch(/^WARN sitemap /);
    expect(lines.at(-1)).toMatch(/2 pages, 0 errors, 1 warnings/);
  });
  it('exits 1 on an error and prints ERROR rule file', () => {
    const r = run('--dir', makeSite(cleanSite({ 'about/index.html': page({ path: '/about/', h1: '' }) })));
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^ERROR h1 about\/index\.html/m);
    expect(r.stdout).toMatch(/1 errors/);
  });
  it('exits 1 with --strict when only warnings exist', () => {
    const files = cleanSite();
    delete files['sitemap-0.xml'];
    expect(run('--dir', makeSite(files), '--strict').status).toBe(1);
  });
  it('exits 1 on a localhost canonical unless --allow-local is given', () => {
    const local = 'http://localhost:4321';
    const files = cleanSite({
      'index.html': page({ path: '/', canonical: `${local}/`, body: '<a href="/about/">a</a>' }),
      'about/index.html': page({ path: '/about/', canonical: `${local}/about/` }),
    });
    const dir = makeSite(files);
    expect(run('--dir', dir).status).toBe(1);
    expect(run('--dir', dir, '--allow-local').status).toBe(0);
  });
  it('exits 2 and says to build first when the folder does not exist', () => {
    const r = run('--dir', join(tmpdir(), 'seo-lint-does-not-exist'));
    expect(r.status).toBe(2);
    expect(r.stdout + r.stderr).toContain('run npm run build first');
  });
  it('exits 2 on an unknown option', () => {
    expect(run('--dir', makeSite(cleanSite()), '--bogus').status).toBe(2);
  });
});
