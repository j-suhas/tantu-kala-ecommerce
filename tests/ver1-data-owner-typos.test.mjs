// VER-1 data tester, owner weekly operations: what happens when Suhas types a price the wrong way.
// products.ts still turns such a product into "sold out" (finding VER-1-data-M1, Minor), but since
// R1-VERFIX `npm run build` runs the content check first, so the typo now stops the build.
import { expect, test, vi } from 'vitest';

const entry = (over) => ({ slug: 'uat-x', name: 'UAT x', image: 'uat.jpg', price: 100, status: 'available', ...over });

for (const [what, price] of [['a price typed in quotes', '199'], ['a price with the rupee sign', '₹199'], ['a price of 0', 0]]) {
  test(`VER-1-data-M1: ${what} makes the product sold out without stopping the build`, async () => {
    vi.resetModules();
    vi.doMock('../src/data/products.json', () => ({ default: [entry({ price })] }));
    const { products } = await import('../src/data/products.ts');
    const p = products.find((x) => x.slug === 'uat-x');
    expect(p.status).toBe('sold_out');
    expect(p.price).toBe(0);
  });
}

test.each([['typed in quotes', '199'], ['with the rupee sign', '₹199'], ['of 0', 0]])('VER-1-data-M1: the content check names a price %s', async (_what, price) => {
  const { validateProducts } = await import('../src/lib/content.ts');
  const taxonomy = (await import('../src/config/taxonomy.mjs')).taxonomy;
  const res = validateProducts([entry({ price, tags: ['type:rakhis'] })], taxonomy, () => true);
  expect(res.map((e) => e.field)).toContain('price');
});
