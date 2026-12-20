// VER-1 data tester, owner weekly operations: what happens when Suhas types a price the wrong way.
// These pass today and record the behaviour (finding VER-1-data-M1, Minor): the site turns the product
// into "sold out" without a build error; only `npm run check:content` names the typo.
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

test('VER-1-data-M1: the content check does name the typed-in-quotes price', async () => {
  const { validateProducts } = await import('../src/lib/content.ts');
  const taxonomy = (await import('../src/config/taxonomy.mjs')).taxonomy;
  const res = validateProducts([entry({ price: '199' })], taxonomy, () => true);
  const text = JSON.stringify(res);
  expect(text).toContain('price');
});
