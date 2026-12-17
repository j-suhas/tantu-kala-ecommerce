// SD-1 data tester: the owner marks a product with the v2 status spelling (ARCHITECTURE §3.1,
// DEFERRED (lead, 17 Dec 2026): needs a decision on what "hidden" means (ARCHITECTURE vs LLD-03); no live product is affected. Remove .fails when fixed.
// src/lib/types.ts). "sd1-data-F5" fails today: all three turn into "available" and can be bought.
import { expect, test, vi } from 'vitest';

const entry = (slug, status) => ({ slug, name: `UAT ${slug}`, image: 'uat.jpg', price: 100, status });

test.fails.each(['sold-out', 'hidden', 'made-to-order'])(
  'sd1-data-F5: status "%s" is not turned into "available"',
  async (status) => {
    vi.resetModules();
    vi.doMock('../src/data/products.json', () => ({ default: [entry('uat-x', status)] }));
    const { products } = await import('../src/data/products.ts');
    // Leaving a hidden product out of the list altogether is also a correct fix.
    expect(products.find((p) => p.slug === 'uat-x')?.status).not.toBe('available');
  },
);
