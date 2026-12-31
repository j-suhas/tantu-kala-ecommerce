// seo-lint: SEO checks over the BUILT site (SEO-8, SEO-4; standard docs/v2/standards/SEO.md section 4).
// Usage: node scripts/ci/seo-lint.mjs [--dir dist] [--strict] [--allow-local]
//   exit 0 = no errors, 1 = at least one error, 2 = the folder is missing or an option is unknown.
// Reads HTML files only: no network, no browser, no Astro import. The site URL is taken from the home
// page's canonical tag. Output is `ERROR|WARN rule file - detail` per finding, then one summary line.
// It never prints page text, only what a finding needs (a length, a link target path).
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRedirects } from '../../src/lib/redirects.mjs';

export const TITLE_MAX = 60; // the standard says "about 60": longer is a warn
export const DESCRIPTION_MAX = 155; // "about 155": longer is a warn
const SITEMAP_NAMES = ['sitemap-index.xml', 'sitemap-0.xml', 'sitemap.xml'];

// ---------------------------------------------------------------------------------------------------
// Reading HTML. Small and tolerant, and linear: comments, <script> and <style> are cut out first with
// indexOf (JSON-LD bodies are kept aside), then tags are read one by one by a scanner that jumps over
// quoted values. A tag that never ends stops the scan (the rest of the file is garbage), so a hostile
// page cannot make it quadratic.
// ---------------------------------------------------------------------------------------------------

const OPENERS = /<!--|<script(?![\w-])|<style(?![\w-])/gi;
const TAG_NAME = /<([A-Za-z][A-Za-z0-9-]*)/y;
const PLAIN_RUN = /[^"'>]*/y;
const ATTR = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]*)))?/g;

/** Index just after the ">" that ends a tag whose attributes start at `from`; -1 if it never ends. */
function tagEnd(s, from) {
  let i = from;
  for (;;) {
    PLAIN_RUN.lastIndex = i;
    i += PLAIN_RUN.exec(s)[0].length;
    if (i >= s.length) return -1;
    if (s[i] === '>') return i + 1;
    const close = s.indexOf(s[i], i + 1); // a quote: jump to its partner
    if (close < 0) return -1;
    i = close + 1;
  }
}

function decode(v) {
  return v
    .replace(/&#x([0-9a-f]{1,6});/gi, (m, h) => safeChar(parseInt(h, 16), m))
    .replace(/&#(\d{1,7});/g, (m, d) => safeChar(Number(d), m))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (m, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[n]);
}
function safeChar(code, fallback) {
  try {
    return String.fromCodePoint(code);
  } catch {
    return fallback;
  }
}

function readAttrs(text) {
  const attrs = new Map();
  for (const m of text.matchAll(ATTR)) {
    const name = m[1].toLowerCase();
    if (!attrs.has(name)) attrs.set(name, decode(m[2] ?? m[3] ?? m[4] ?? ''));
  }
  return attrs;
}

/** Cut out comments, scripts and styles. Returns the rest and the JSON-LD bodies. */
function stripBlocks(html) {
  const jsonld = [];
  let out = '';
  let pos = 0;
  for (;;) {
    OPENERS.lastIndex = pos;
    const m = OPENERS.exec(html);
    if (!m) return { doc: out + html.slice(pos), jsonld };
    out += html.slice(pos, m.index) + ' ';
    const kind = m[0].toLowerCase();
    if (kind === '<!--') {
      const end = html.indexOf('-->', m.index + 4);
      pos = end < 0 ? html.length : end + 3;
      continue;
    }
    const attrsStart = m.index + m[0].length;
    const open = tagEnd(html, attrsStart);
    if (open < 0) return { doc: out, jsonld };
    const name = kind.slice(1);
    const closer = new RegExp(`</${name}(?![\\w-])[^>]*>`, 'gi');
    closer.lastIndex = open;
    const c = closer.exec(html);
    const body = html.slice(open, c ? c.index : html.length);
    if (name === 'script') {
      const type = (readAttrs(html.slice(attrsStart, open - 1)).get('type') ?? '').trim().toLowerCase();
      if (type.startsWith('application/ld+json')) jsonld.push(body.trim());
    }
    pos = c ? c.index + c[0].length : html.length;
  }
}

/** Every start tag of the cleaned document: { name, attrs, start, end }. */
function readTags(doc) {
  const tags = [];
  let i = 0;
  while ((i = doc.indexOf('<', i)) >= 0) {
    TAG_NAME.lastIndex = i;
    const m = TAG_NAME.exec(doc);
    if (!m) {
      i++;
      continue;
    }
    const end = tagEnd(doc, i + m[0].length);
    if (end < 0) break;
    tags.push({ name: m[1].toLowerCase(), attrs: readAttrs(doc.slice(i + m[0].length, end - 1)), start: i, end });
    i = end;
  }
  return tags;
}

const squash = (s) => decode(s).replace(/\s+/g, ' ').trim();

/**
 * What the checks need from one page.
 * title/descriptions/canonicals/noindex count only inside <head> (an SVG <title> in the body is not the page title).
 * @returns {{title: string|null, descriptions: string[], canonicals: string[], h1Count: number,
 *   imgs: {alt: string|null, hidden: boolean}[], links: string[], jsonld: string[], noindex: boolean}}
 */
export function parsePage(html) {
  const { doc, jsonld } = stripBlocks(html);
  const tags = readTags(doc);
  const headClose = /<\/head(?![\w-])/i.exec(doc);
  const headEnd = headClose ? headClose.index : Infinity;
  const page = { title: null, descriptions: [], canonicals: [], h1Count: 0, imgs: [], links: [], jsonld, noindex: false };
  for (const t of tags) {
    const inHead = t.start < headEnd;
    if (t.name === 'h1') page.h1Count++;
    else if (t.name === 'img') {
      const role = (t.attrs.get('role') ?? '').trim().toLowerCase();
      page.imgs.push({
        alt: t.attrs.has('alt') ? t.attrs.get('alt') : null,
        hidden: (t.attrs.get('aria-hidden') ?? '').trim().toLowerCase() === 'true' || role === 'presentation' || role === 'none',
      });
    } else if (t.name === 'a' && t.attrs.has('href')) page.links.push(t.attrs.get('href').trim());
    else if (t.name === 'title' && inHead && page.title === null) {
      const close = /<\/title(?![\w-])/gi;
      close.lastIndex = t.end;
      const c = close.exec(doc);
      page.title = squash(doc.slice(t.end, c ? c.index : doc.length));
    } else if (t.name === 'meta' && inHead) {
      const name = (t.attrs.get('name') ?? '').trim().toLowerCase();
      const content = t.attrs.get('content') ?? '';
      if (name === 'description') page.descriptions.push(squash(content));
      else if ((name === 'robots' || name === 'googlebot') && /(^|[\s,])(noindex|none)($|[\s,])/i.test(content)) page.noindex = true;
    } else if (t.name === 'link' && inHead) {
      const rel = (t.attrs.get('rel') ?? '').toLowerCase().split(/\s+/);
      if (rel.includes('canonical')) page.canonicals.push((t.attrs.get('href') ?? '').trim());
    }
  }
  return page;
}

// ---------------------------------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------------------------------

/** All files under `dir` as "/a/b.ext" paths (forward slashes). */
function listFiles(dir) {
  const out = [];
  const walk = (abs, rel) => {
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(abs, e.name), `${rel}/${e.name}`);
      else out.push(`${rel}/${e.name}`);
    }
  };
  walk(dir, '');
  return out;
}

/** "about/index.html" -> "/about/", "index.html" -> "/", "legal.html" -> "/legal". */
export function pagePathOf(rel) {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel.replace(/\.html$/i, '')}`;
}

/** A path with a trailing slash unless its last segment looks like a file. */
const slashed = (p) => (p.endsWith('/') || /\.[A-Za-z0-9]+$/.test(p) ? p : `${p}/`);

function safeDecode(p) {
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
}

function parseUrl(v, base) {
  try {
    return new URL(v, base);
  } catch {
    return null;
  }
}

function jsonldProblem(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return 'block is not valid JSON';
  }
  for (const node of Array.isArray(data) ? data : [data]) {
    if (node === null || typeof node !== 'object' || Array.isArray(node)) return 'block is not a JSON object';
    if (!('@context' in node)) return 'block has no @context';
    if (Array.isArray(node['@graph'])) {
      if (node['@graph'].some((g) => g === null || typeof g !== 'object' || !('@type' in g))) return '@graph item has no @type';
    } else if (!('@type' in node)) return 'block has no @type';
  }
  return null;
}

/**
 * Lint a built site folder.
 * @param {string} dir
 * @param {{strict?: boolean, allowLocal?: boolean, redirects?: {from: string}[]}} [opts]
 * @returns {{pages: number, findings: {level: 'ERROR'|'WARN', rule: string, file: string, detail: string}[]}}
 */
export function lintSite(dir, { strict = false, allowLocal = false, redirects } = {}) {
  const files = new Set(listFiles(dir));
  // Only what the built site holds: a rule that never reached _redirects there redirects nobody.
  redirects ??= files.has('/_redirects') ? parseRedirects(readFileSync(join(dir, '_redirects'), 'utf8')) : [];
  const redirectFroms = new Set(redirects.map((r) => r.from));
  const findings = [];
  const add = (level, rule, file, detail = '') => findings.push({ level, rule, file, detail });

  // Read every HTML file; 404.html is not a page to index.
  const pages = []; // indexable
  const noindexPages = [];
  for (const f of [...files].filter((p) => /\.html$/i.test(p)).sort()) {
    const rel = f.slice(1);
    if (rel === '404.html') continue;
    const info = { file: rel, path: pagePathOf(rel), ...parsePage(readFileSync(join(dir, rel), 'utf8')) };
    (info.noindex ? noindexPages : pages).push(info);
  }

  // The site's own origin comes from the home page.
  const home = [...pages, ...noindexPages].find((p) => p.file === 'index.html');
  const homeUrl = home?.canonicals.length ? parseUrl(home.canonicals[0]) : null;
  const siteBase = homeUrl ? homeUrl.origin : 'https://site.invalid';

  const titles = new Map();
  const descriptions = new Map();
  const group = (map, key, file) => map.set(key, [...(map.get(key) ?? []), file]);

  for (const p of pages) {
    // 1 title
    if (!p.title) add('ERROR', 'title', p.file, 'missing or empty');
    else {
      group(titles, p.title, p.file);
      if (p.title.length > TITLE_MAX) add('WARN', 'title', p.file, `${p.title.length} characters (about ${TITLE_MAX})`);
    }
    // 2 description
    const desc = p.descriptions[0];
    if (!desc) add('ERROR', 'description', p.file, 'missing or empty');
    else {
      group(descriptions, desc, p.file);
      if (desc.length > DESCRIPTION_MAX) add('WARN', 'description', p.file, `${desc.length} characters (about ${DESCRIPTION_MAX})`);
    }
    // 3 h1
    if (p.h1Count !== 1) add('ERROR', 'h1', p.file, `${p.h1Count} h1 tags (need exactly 1)`);
    // 4 canonical
    if (p.canonicals.length !== 1) add('ERROR', 'canonical', p.file, `${p.canonicals.length} canonical tags (need exactly 1)`);
    else {
      const u = /^https?:\/\//i.test(p.canonicals[0]) ? parseUrl(p.canonicals[0]) : null;
      const local = u && u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
      if (!u) add('ERROR', 'canonical', p.file, 'not an absolute URL');
      else if (u.protocol !== 'https:' && !(local && allowLocal)) add('ERROR', 'canonical', p.file, local ? 'localhost canonical on a production build' : 'not https');
      else if (homeUrl && u.origin !== homeUrl.origin) add('ERROR', 'canonical', p.file, 'different origin from the home page');
      else if (u.search || u.hash) add('ERROR', 'canonical', p.file, 'has a query or a fragment');
      else if (u.pathname !== p.path) add('ERROR', 'canonical', p.file, `path ${u.pathname} is not the page path ${p.path}`);
    }
  }

  // Checks 5, 6 and 8 and js-link apply to every page a visitor can open (404.html excepted), so adding
  // `noindex` to a page (the cart) never hides a broken link, a missing alt or a bad JSON-LD block there.
  for (const p of [...pages, ...noindexPages]) {
    // 5 img-alt (one finding per kind per page, with a count)
    const noAlt = p.imgs.filter((i) => i.alt === null).length;
    const emptyAlt = p.imgs.filter((i) => i.alt !== null && i.alt.trim() === '' && !i.hidden).length;
    if (noAlt) add('ERROR', 'img-alt', p.file, `${noAlt} image(s) without an alt attribute`);
    if (emptyAlt) add('WARN', 'img-alt', p.file, `${emptyAlt} image(s) with an empty alt (not marked decorative)`);
    // 6 links
    const seen = new Set();
    let jsLinks = 0;
    for (const href of p.links) {
      if (!href || href.startsWith('#')) continue;
      const scheme = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(href)?.[1].toLowerCase();
      if (scheme === 'javascript') {
        jsLinks++;
        continue;
      }
      if (scheme && scheme !== 'http' && scheme !== 'https') continue;
      const u = parseUrl(href, siteBase + p.path);
      if (!u || u.host !== new URL(siteBase).host) continue;
      const path = safeDecode(u.pathname);
      if (seen.has(path)) continue;
      seen.add(path);
      const found =
        (!path.endsWith('/') && files.has(path)) ||
        files.has(`${path.endsWith('/') ? path : `${path}/`}index.html`) ||
        (!path.endsWith('/') && files.has(`${path}.html`)) ||
        redirectFroms.has(path) ||
        redirectFroms.has(slashed(path)) ||
        redirectFroms.has(path.replace(/\/$/, ''));
      // Print the encoded path, cut short: a hostile href must not put a newline or a wall of text in the log.
      if (!found) add('ERROR', 'links', p.file, `no built page or redirect for ${u.pathname.slice(0, 120)}`);
    }
    if (jsLinks) add('ERROR', 'js-link', p.file, `${jsLinks} javascript: link(s)`);
    // 8 jsonld
    for (const block of p.jsonld) {
      const problem = jsonldProblem(block);
      if (problem) add('ERROR', 'jsonld', p.file, problem);
    }
  }

  // Uniqueness (1 and 2): report every page that shares a value.
  for (const [rule, map] of [['title', titles], ['description', descriptions]]) {
    for (const list of map.values()) {
      if (list.length > 1) for (const f of list) add('ERROR', rule, f, `duplicate: shared with ${list.length - 1} other page(s)`);
    }
  }

  // 7 and 9: sitemap
  const listed = new Set();
  const visited = new Set();
  const readSitemap = (abs) => {
    if (visited.has(abs)) return;
    visited.add(abs);
    const xml = readFileSync(join(dir, abs.slice(1)), 'utf8');
    for (const m of xml.matchAll(/<loc>([^<]*)<\/loc>/gi)) {
      const u = parseUrl(decode(m[1].trim()));
      if (!u) continue;
      if (u.pathname.endsWith('.xml') && files.has(u.pathname)) readSitemap(u.pathname);
      else listed.add(slashed(u.pathname));
    }
  };
  const sitemaps = SITEMAP_NAMES.map((n) => `/${n}`).filter((n) => files.has(n));
  if (!sitemaps.length) add('WARN', 'sitemap', 'sitemap.xml', 'no sitemap yet (task L7-1)');
  else {
    sitemaps.forEach(readSitemap);
    for (const p of pages) if (!listed.has(slashed(p.path))) add('ERROR', 'sitemap', p.file, 'indexable page is not listed in the sitemap');
    for (const p of noindexPages) if (listed.has(slashed(p.path))) add('ERROR', 'noindex-listed', p.file, 'noindex page is listed in the sitemap');
  }

  if (strict) for (const f of findings) f.level = 'ERROR';
  return { pages: pages.length, findings };
}

// ---------------------------------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------------------------------

function main(argv = process.argv.slice(2)) {
  let dir = 'dist';
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--strict') opts.strict = true;
    else if (a === '--allow-local') opts.allowLocal = true;
    else if (a === '--dir' && argv[i + 1] && !argv[i + 1].startsWith('--')) dir = argv[++i];
    else {
      console.error(`seo-lint: unknown or incomplete option "${a}". Usage: seo-lint.mjs [--dir dist] [--strict] [--allow-local]`);
      process.exitCode = 2;
      return;
    }
  }
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    console.error(`seo-lint: folder "${dir}" not found: run npm run build first`);
    process.exitCode = 2;
    return;
  }
  const { pages, findings } = lintSite(dir, opts);
  for (const f of findings) console.log(`${f.level} ${f.rule} ${f.file}${f.detail ? ` - ${f.detail}` : ''}`);
  const errors = findings.filter((f) => f.level === 'ERROR').length;
  console.log(`seo-lint: ${pages} pages, ${errors} errors, ${findings.length - errors} warnings`);
  process.exitCode = errors ? 1 : 0;
}

// Run only when started directly. The path is resolved first: through a symlink or a junction Node reports
// the real path in `import.meta.url` but not in `argv[1]`, and a script that silently does nothing would
// look like a pass in CI.
const startedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (startedDirectly) main();
