// L1-4: a wrong collection file stops the content step of the build. Whole folders are copied to a temp
// place and made-up data is written there, so the real catalogue is never read or changed.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';

vi.setConfig({ testTimeout: 60000 });

const made: string[] = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

const PRODUCT = { shortDescription: 'Line one.', slug: 'fixture-thing', name: 'Fixture thing', price: 100, image: 'fixture.jpg', status: 'available', tags: ['type:rakhis', 'fixture-tag'] };

function checkContent(collections: string) {
  const root = mkdtempSync(join(tmpdir(), 'collection-check-'));
  made.push(root);
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  for (const folder of ['scripts', 'src/lib', 'src/config', 'src/components/campaign']) {
    cpSync(folder, join(root, folder), { recursive: true });
  }
  write('src/config/collections.mjs', collections);
  write('src/config/seasons.mjs', "export const activeSeason = 'diwali';\nexport const HOME_SCENE = { image: 'threads', phoneImage: 'threads', alt: 'Threads' };");
  for (const ending of ['webp', 'jpg']) write(`public/images/home/threads-480.${ending}`, '');
  write('src/config/campaigns.mjs', 'export const CAMPAIGNS = [];');
  write('package.json', '{"type":"module"}');
  write('src/data/products.json', JSON.stringify([PRODUCT, { ...PRODUCT, slug: 'fixture-other', name: 'Fixture other', shortDescription: 'Line two.', tags: ['type:rakhis', 'other-tag'] }]));
  write('public/images/products/fixture.jpg', '');
  write('public/images/products/fixture.webp', '');
  return spawnSync(process.execPath, [join(root, 'scripts/validate-content.mjs'), '--strict'], { encoding: 'utf8', timeout: 60000 });
}

const entry = (query: string) => `export const COLLECTIONS = [{ slug: 'fixture-picks', title: 'Picks', blurb: 'Text.', query: ${query} }];`;

describe('the collection step of the content check', () => {
  test('passes an empty list and a good entry', () => {
    for (const file of ['export const COLLECTIONS = [];', entry("{ tags: ['fixture-tag'] }")]) {
      const r = checkContent(file);
      expect(r.stderr).toBe('');
      expect(r.status).toBe(0);
      expect(r.stdout).not.toContain('collection "');
    }
  });

  test('stops on a wrong entry and says what to write', () => {
    const r = checkContent(entry("{ types: ['rakhis'] }"));
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/collections.mjs: collection "fixture-picks"');
    expect(r.stdout).toContain('/shop/rakhis/');
  });

  test('a collection with nothing to show is a notice and the build goes on', () => {
    const r = checkContent(entry("{ types: ['car-decor', 'jewellery'] }"));
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('NOTICE: src/config/collections.mjs: collection "fixture-picks" matches no piece');
  });

  test('a file with a slip in it gives a plain hint, not a stack trace', () => {
    const r = checkContent("export const COLLECTIONS = [{ slug: 'a' title: 'b' }];");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/collections.mjs cannot be read. Look for a value without quotes');
    expect(r.stderr).not.toContain('at ');
  });
});
