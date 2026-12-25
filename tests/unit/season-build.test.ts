// SEASON-1: a wrong season file stops the content step of the build. Whole folders are copied to a temp
// place and made-up data is written there, so the real catalogue is never read or changed.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';

vi.setConfig({ testTimeout: 60000 });

const made: string[] = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

const PRODUCT = { shortDescription: 'A made-up line.', slug: 'fixture-thing', name: 'Fixture thing', price: 100, image: 'fixture.jpg', status: 'available', tags: ['type:rakhis'] };

function checkContent(seasons: string) {
  const root = mkdtempSync(join(tmpdir(), 'season-check-'));
  made.push(root);
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  for (const folder of ['scripts', 'src/lib', 'src/config', 'src/components/campaign']) {
    cpSync(folder, join(root, folder), { recursive: true });
  }
  write('src/config/seasons.mjs', seasons);
  write('src/config/campaigns.mjs', 'export const CAMPAIGNS = [];');
  write('package.json', '{"type":"module"}');
  write('src/data/products.json', JSON.stringify([PRODUCT]));
  write('public/images/products/fixture.jpg', '');
  write('public/images/products/fixture.webp', '');
  return spawnSync(process.execPath, [join(root, 'scripts/validate-content.mjs'), '--strict'], { encoding: 'utf8', timeout: 60000 });
}

describe('the season step of the content check', () => {
  test('passes a good season file', () => {
    const r = checkContent("export const activeSeason = 'diwali';\nexport const SEASON_HOMES = {};");
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  test('stops on an unknown season and says what to write', () => {
    const r = checkContent("export const activeSeason = 'divali';");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/seasons.mjs: activeSeason is "divali". Write one of');
    expect(r.stdout).toContain('"diwali"');
  });

  test('stops on a home page piece that does not exist', () => {
    const r = checkContent(
      "export const activeSeason = 'diwali';\nexport const SEASON_HOMES = { diwali: { hero: 'fixture-thing', heroAlt: 'A thing', featured: ['fixture-thin'] } };",
    );
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('featured "fixture-thin" is not a product');
  });

  test('a file with a slip in it gives a plain hint, not a stack trace', () => {
    const r = checkContent("export const activeSeason = 'diwali'\nexport const SEASON_HOMES = { diwali: { hero: 'a' featured: [] } };");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/seasons.mjs cannot be read. Look for a value without quotes');
    expect(r.stderr).not.toContain('at ');
  });
});
