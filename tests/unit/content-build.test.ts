// R2-HARDEN (#77): runs the real content check, the first step of `npm run build`, on a fixture
// catalogue. The script reads fixed paths, so it is copied with what it imports into a temp folder;
// the fixture is written there and the real catalogue is never read or changed.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';

const made: string[] = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

const entry = (over: Record<string, unknown> = {}) => ({
  slug: 'fixture-thing',
  name: 'Fixture thing',
  price: 100,
  image: 'fixture.jpg',
  status: 'available',
  tags: ['type:rakhis'],
  ...over,
});

function checkContent(catalogue: unknown[] | string) {
  const root = mkdtempSync(join(tmpdir(), 'content-check-'));
  made.push(root);
  const at = (file: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    return join(root, file);
  };
  for (const f of ['scripts/validate-content.mjs', 'src/lib/content.ts', 'src/lib/content-json.ts', 'src/config/taxonomy.mjs']) copyFileSync(f, at(f));
  writeFileSync(at('package.json'), '{"type":"module"}');
  writeFileSync(at('src/data/products.json'), typeof catalogue === 'string' ? catalogue : JSON.stringify(catalogue));
  writeFileSync(at('public/images/products/fixture.jpg'), '');
  return spawnSync(process.execPath, [join(root, 'scripts/validate-content.mjs')], { encoding: 'utf8', timeout: 60000 });
}

describe('the content step of the build', () => {
  test('passes a good fixture, so the failures below are about the field under test', () => {
    const r = checkContent([entry()]);
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  test('stops on a price of 0 and names the piece and the fix', () => {
    const r = checkContent([entry({ price: 0 })]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('fixture-thing: price: 0 must be a whole number of rupees above 0, such as 149, or null');
  });

  test('a broken file gives the line and a plain hint, not a stack trace', () => {
    const r = checkContent('[\n  { "slug": "fixture-thing", "discountPercent": 20% }\n]');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('line 2, in product "fixture-thing": write only the number');
    expect(r.stderr).not.toContain('SyntaxError');
  });

  test('prints the errors last, after the warnings', () => {
    const r = checkContent([entry({ price: 0 })]);
    expect(r.stdout.indexOf('## Errors')).toBeGreaterThan(r.stdout.indexOf('## Audit warnings'));
    expect(r.stdout.trimEnd().split('\n').at(-1)).toContain('fixture-thing: price:');
  });

  // Today's behaviour, pinned as it is (R2-HARDEN item 4): the build refuses a missing status.
  test('stops on a product with no status', () => {
    const r = checkContent([entry({ status: undefined })]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('fixture-thing: status: "undefined" is not a known status');
  });
});

// The site's own readers, if such an entry reaches them (`astro dev`, or `astro build` on its own).
describe('a product with no status, as the shop reads it today', () => {
  test('is buyable and reads "Made to order"', async () => {
    vi.doMock('../../src/data/products.json', () => ({ default: [entry({ status: undefined })] }));
    const { products, isBuyable } = await import('../../src/data/products');
    const { buildCatalog, statusLabel } = await import('../../src/lib/catalog');
    const { taxonomy } = await import('../../src/config/taxonomy.mjs');
    expect(products.map((p) => p.slug)).toEqual(['fixture-thing']); // the fixture, not the real catalogue
    expect(products[0].status).toBe('available');
    expect(isBuyable(products[0])).toBe(true);
    expect(statusLabel(products[0].status)).toBe('Made to order');
    const card = buildCatalog([entry({ status: undefined })], taxonomy)[0];
    expect(statusLabel(card.status)).toBe('Made to order');
  });
});
