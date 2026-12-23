// R1-VERFIX: `npm run build` is the one command that makes the shipped site, so it must run the
// content check first (a typo in products.json stops the build) and the CSP hashing last.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const steps: string[] = pkg.scripts.build.split('&&').map((s: string) => s.trim());

describe('npm run build', () => {
  test('checks content, builds, writes the CSP hashes, then checks them', () => {
    expect(steps).toHaveLength(4);
    expect(steps[0]).toMatch(/validate-content\.mjs/);
    expect(steps[1]).toMatch(/^astro build/);
    expect(steps[2]).toMatch(/csp-hashes\.mjs/);
    expect(steps[3]).toBe('node scripts/check-csp.mjs');
  });
  test('the content step is not the forgiving kind that ignores errors', () => {
    expect(steps[0]).not.toMatch(/\|\|/);
  });
  test('check:csp exists', () => {
    expect(pkg.scripts['check:csp']).toMatch(/check-csp\.mjs/);
  });
});
