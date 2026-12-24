// The one door to the shop's settings and reviews for pages (PB-1). The generated file is made up here, so
// the test does not depend on what the last build left behind.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GENERATED } from '../../scripts/pull-site-data.mjs';
import { SETTINGS } from '../../src/config/settings.mjs';
import { choose } from '../../src/data/site-data';
import sample from '../../src/data/fixtures/site-data.sample.json';

describe('site data', () => {
  it('without a generated file: the committed settings and no reviews', () => {
    expect(choose({})).toEqual({ settings: SETTINGS, reviews: [], settingsVersion: 'committed', source: 'defaults' });
  });

  it('with one: what the file holds', () => {
    const data = { ...sample, source: 'sheet' as const };
    expect(choose({ './generated/site-data.json': data })).toEqual(data);
  });

  it('gives pages the four values', async () => {
    const door = await import('../../src/data/site-data');
    expect(Object.keys(door).sort()).toEqual(['choose', 'reviews', 'settings', 'settingsVersion', 'source']);
  });
});

it('pages read the same file as the build writes', () => {
  const [, glob] = /import\.meta\.glob<SiteData>\('([^']+)'/.exec(readFileSync('src/data/site-data.ts', 'utf8'))!;
  expect(join('src/data', glob)).toBe(join(GENERATED));
});

// It would send every review to every phone. Followed through every file a browser script imports.
it('no browser script reaches site-data.ts', () => {
  const IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g;
  const importsOf = (code: string) => [...code.matchAll(IMPORT)].map((m) => m[1]);
  const find = (from: string, name: string) => {
    if (!/^(?:\.|@\/|\/src\/)/.test(name)) return null; // a package
    const base = name.startsWith('.') ? resolve(dirname(from), name) : resolve('src', name.replace(/^(?:@|\/src)\//, ''));
    return ['', '.ts', '.tsx', '.mjs', '.js', '/index.ts'].map((end) => base + end).find((f) => /\.\w+$/.test(f) && existsSync(f)) ?? null;
  };

  const files = readdirSync('src', { recursive: true }).map((f) => join('src', String(f)));
  const waiting: [string, string][] = []; // file, the script it came from
  for (const file of files) {
    if (/\.[jt]sx$/.test(file) || /^src[\\/]scripts[\\/].+\.[jt]s$/.test(file)) waiting.push([resolve(file), file]);
    if (!file.endsWith('.astro')) continue;
    for (const [, open, code] of readFileSync(file, 'utf8').matchAll(/<script\b([^>]*)>([^]*?)<\/script>/g)) {
      const names = [...importsOf(code), ...[...open.matchAll(/\bsrc=["']([^"']+)["']/g)].map((m) => m[1])];
      for (const name of names) {
        const found = find(resolve(file), name);
        if (found) waiting.push([found, file]);
      }
    }
  }
  expect(waiting.length).toBeGreaterThan(5); // it found the scripts at all

  const door = resolve('src/data/site-data.ts');
  const seen = new Set<string>();
  const guilty: string[] = [];
  for (let next = waiting.pop(); next; next = waiting.pop()) {
    const [file, start] = next;
    if (file === door) guilty.push(start);
    if (seen.has(file) || !/\.(?:[jt]sx?|mjs)$/.test(file)) continue;
    seen.add(file);
    for (const name of importsOf(readFileSync(file, 'utf8'))) {
      const found = find(file, name);
      if (found) waiting.push([found, start]);
    }
  }
  expect(guilty).toEqual([]);
});
