// SD-1 data tester: LLD-06 §3 (order.payInfo): "Ref + pay-link token (B-3) must match".
// "sd1-data-F4" fails today: the shared type allows the ref only.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('sd1-data-F4: the order.payInfo payload carries the pay-link token', () => {
  const src = readFileSync(new URL('../src/lib/types.ts', import.meta.url), 'utf8');
  const payload = src.match(/'order\.payInfo':\s*\{\s*payload:\s*\{([^}]*)\}/)?.[1];
  expect(payload, 'order.payInfo payload not found in types.ts').toBeTruthy();
  expect(payload).toMatch(/\b(t|\w*[Tt]oken)\s*:/);
});
