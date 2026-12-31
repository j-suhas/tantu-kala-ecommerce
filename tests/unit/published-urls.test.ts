// Final review 3.2: a piece that the live shop published cannot be deleted, hidden or renamed with a green
// check, also when nobody added its address to url-registry.json. The script tests run in a copy of the
// check in a throwaway git folder, with made-up pieces.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { explainMissing, publishedPaths } from '../../src/lib/redirects.mjs';

const piece = (slug: string, over: Record<string, unknown> = {}) => ({
  slug,
  name: `Trial ${slug}`,
  image: `${slug}.jpg`,
  status: 'available',
  tags: ['type:rakhis'],
  ...over,
});

describe('publishedPaths', () => {
  test('every shown piece has its page; a hidden or unfinished entry has none', () => {
    const products = [piece('a'), piece('b', { status: 'sold-out' }), piece('c', { status: 'hidden' }), piece('d', { image: '' }), null];
    expect(publishedPaths(products, { shop: false })).toEqual(['/products/a/', '/products/b/']);
  });
  test('with shop pages: the shop, each type in use and each occasion in use', () => {
    const products = [
      piece('a', { tags: ['type:rakhis', 'occasion:diwali'] }),
      piece('b', { tags: ['type:jewellery', 'occasion:any'] }),
      piece('c', { status: 'hidden', tags: ['type:home-decor'] }),
    ];
    expect(publishedPaths(products, { shop: true }).sort()).toEqual([
      '/occasions/diwali/', '/products/a/', '/products/b/', '/shop/', '/shop/jewellery/', '/shop/rakhis/',
    ]);
  });
  test('a file that is not a list publishes nothing', () => {
    expect(publishedPaths({}, { shop: true })).toEqual([]);
  });
});

describe('explainMissing', () => {
  test('a product address says which piece and what to do', () => {
    expect(explainMissing('/products/blue-thing/')).toBe(
      'The product "blue-thing" was published and is gone: deleted, hidden or given another "slug". Put it back with "status": "sold-out", or ask a developer to add a redirect in src/config/redirects.mjs.',
    );
  });
  test('a type page names the tag', () => {
    expect(explainMissing('/shop/jewellery/')).toBe(
      'No shown product has the tag "type:jewellery" any more, so this page is gone. Keep one such product (with "status": "sold-out" if you cannot sell it), or ask a developer to add a redirect in src/config/redirects.mjs.',
    );
  });
  test('any other address', () => {
    expect(explainMissing('/about/')).toBe('This page was published and is not built any more. Ask a developer to bring it back or add a redirect in src/config/redirects.mjs.');
  });
});

const made: string[] = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** A git folder whose `origin/<ref>` publishes `before`, with an empty registry. */
function shop(before: unknown[], { ref = 'main', shopPages = false, registry = [] as string[] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'published-urls-'));
  made.push(root);
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  for (const f of ['scripts/check-url-registry.mjs', 'src/lib/redirects.mjs', 'src/config/redirects.mjs']) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(f, join(root, f));
  }
  const list = (paths: string[]) => JSON.stringify({ urls: paths.map((path) => ({ path })) });
  write('src/data/products.json', JSON.stringify(before));
  write('src/data/url-registry.json', list(registry));
  if (shopPages) write('src/pages/shop/[type].astro', '');
  write('dist/index.html', '');
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'pipe' });
  git('init', '-q');
  git('add', 'src');
  git('commit', '-qm', 'published');
  git('update-ref', `refs/remotes/origin/${ref}`, 'HEAD');
  const build = (...paths: string[]) => paths.forEach((p) => write(`dist${p}index.html`, ''));
  const check = (base = '') =>
    spawnSync(process.execPath, [join(root, 'scripts/check-url-registry.mjs')], { encoding: 'utf8', env: { ...process.env, GITHUB_BASE_REF: base } });
  return { root, write, build, check };
}

describe('the URL check knows what the live shop published', () => {
  test('a deleted piece that no list names turns it red', () => {
    const s = shop([piece('kept'), piece('dropped')]);
    s.write('src/data/products.json', JSON.stringify([piece('kept')]));
    s.build('/products/kept/');
    const r = s.check();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('/products/dropped/');
    expect(r.stderr).toContain('The product "dropped" was published and is gone');
    expect(r.stderr).not.toContain('/products/kept/');
  });

  test('a type page that goes away turns it red', () => {
    const s = shop([piece('a'), piece('b', { tags: ['type:jewellery'] })], { shopPages: true });
    s.build('/products/a/', '/products/b/', '/shop/', '/shop/rakhis/');
    const r = s.check();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('1 published URL(s)');
    expect(r.stderr).toContain('/shop/jewellery/');
  });

  test('the branch that a pull request goes into counts too, and so does its address list', () => {
    const s = shop([piece('new-one')], { ref: 'release/next', registry: ['/old-page/'] });
    s.write('src/data/url-registry.json', '{"urls":[]}');
    const r = s.check('release/next');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('/products/new-one/');
    expect(r.stderr).toContain('/old-page/');
  });

  test('all built: green, and it says what it compared with', () => {
    const s = shop([piece('kept')]);
    s.build('/products/kept/');
    const r = s.check();
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Compared with url-registry.json and with what origin/main publishes.');
  });

  test('with no published branch it says that it looked at the list only', () => {
    const s = shop([piece('a')], { ref: 'some-other-branch' });
    const r = s.check();
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Looked at url-registry.json only: git has no published version here to compare with.');
  });
});
