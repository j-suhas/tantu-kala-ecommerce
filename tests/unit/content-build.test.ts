// R2-HARDEN (#77): runs the real content check, the first step of `npm run build`, on a fixture
// catalogue. The script reads fixed paths, so it is copied with what it imports into a temp folder;
// the fixture is written there and the real catalogue is never read or changed.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  shortDescription: 'A made-up line for the fixture.',
  ...over,
});

const SETTINGS_FILE = readFileSync('src/config/settings.mjs', 'utf8');

function checkContent(catalogue: unknown[] | string, campaigns = 'export const CAMPAIGNS = [];', settings = SETTINGS_FILE) {
  const root = mkdtempSync(join(tmpdir(), 'content-check-'));
  made.push(root);
  const at = (file: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    return join(root, file);
  };
  const copied = ['src/lib/content.ts', 'src/lib/content-json.ts', 'src/lib/campaign.ts', 'src/components/campaign/pieces.ts', 'src/lib/pricing.ts', 'src/lib/settings-schema.ts', 'src/lib/api-guards.ts', 'src/config/taxonomy.mjs'];
  for (const f of ['scripts/validate-content.mjs', ...copied]) copyFileSync(f, at(f));
  for (const f of ['scripts/check-season.mjs', 'src/lib/season.ts', 'src/lib/filters.ts']) copyFileSync(f, at(f));
  for (const f of ['scripts/check-collections.mjs', 'src/lib/collections.ts', 'src/lib/urls.ts']) copyFileSync(f, at(f));
  writeFileSync(at('src/config/collections.mjs'), 'export const COLLECTIONS = [];');
  writeFileSync(at('src/config/seasons.mjs'), "export const activeSeason = 'diwali';\nexport const HOME_SCENE = { image: 'threads', phoneImage: 'threads', alt: 'Threads' };");
  for (const ending of ['webp', 'jpg']) writeFileSync(at(`public/images/home/threads-480.${ending}`), '');
  writeFileSync(at('src/config/campaigns.mjs'), campaigns);
  writeFileSync(at('src/config/settings.mjs'), settings);
  writeFileSync(at('package.json'), '{"type":"module"}');
  writeFileSync(at('src/data/products.json'), typeof catalogue === 'string' ? catalogue : JSON.stringify(catalogue));
  writeFileSync(at('public/images/products/fixture.jpg'), '');
  writeFileSync(at('public/images/products/fixture.webp'), '');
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
    expect(r.stdout).toContain('fixture-thing: status: missing; write');
  });
});

// The settings in the repository pass the same check as the ones from the Sheet (PB-1).
describe('the settings step', () => {
  const run = (settings: string) => checkContent([entry()], undefined, settings);

  test('stops on a value that is not allowed, and names the file and the setting', () => {
    const r = run('export const SETTINGS = { shipping: { standard: 890, freeAbove: 599 } };');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/settings.mjs: shipping.standard: must be a whole number from 0 to 500');
  });

  test('gives a hint when the file cannot be read', () => {
    const r = run('export const SETTINGS = { shipping: ');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/settings.mjs cannot be read. Look for a missing comma');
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

describe('the festival list in the content step', () => {
  test('says why a festival is hidden, without stopping', () => {
    const r = run(festival().replaceAll('2027', '2099'));
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('The festival "Diwali 2099" is hidden: no piece on sale has the tag occasion:diwali. Add the tag to a product.');
  });

  const festival = (extra = '') =>
    `export const CAMPAIGNS = [{ id: 'diwali-2027', name: 'Diwali 2027', occasionTag: 'occasion:diwali', ` +
    `startISO: '2027-10-01T00:00+05:30', cutoffISO: '2027-10-20T23:59+05:30', endISO: '2027-10-29T23:59+05:30', ` +
    `bannerText: 'Fixture banner'${extra} }];`;
  const run = (campaigns: string) => checkContent([entry()], campaigns);

  test('passes a good festival', () => {
    const r = run(festival());
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  test('stops on a sales goal', () => {
    const r = run(festival(', revenueTarget: 50000'));
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/campaigns.mjs: campaign "diwali-2027": remove "revenueTarget"');
  });

  test('stops on a sales goal written in a comment', () => {
    const r = run('// revenue target 50000\nexport const CAMPAIGNS = [];');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('mentions a revenue target');
  });

  test('says which file is broken and what to look for', () => {
    const r = run("export const CAMPAIGNS = [{ name: 'Mother's Day' }];");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/campaigns.mjs cannot be read. Look for a missing comma');
  });
});
