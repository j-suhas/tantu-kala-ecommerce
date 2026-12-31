// tk-test-breaker, L3-3 part B. Builds the site with made-up pieces, a festival and an offer code, in memory, into uat/.
// As e2e/l2-1-build.mjs: no file in src/ is touched. node work/L3-3/tests/switch/shop.mjs <uat/folder> <all|zero> <order address>
import { build } from 'astro';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [out, kind, api] = process.argv.slice(2);
if (!/^uat[\\/]/.test(out) || !/^http:\/\/localhost:\d+\//.test(api)) throw new Error('uat/ and localhost only');
process.env.PUBLIC_API_URL = process.env.PUBLIC_ORDER_WEBHOOK_URL = api;
const real = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
const made = (slug, name, more) => ({
  slug, name, price: 500, image: real[0].image, status: 'available', stock: null, shortDescription: 'Fixture', description: 'Fixture',
  tags: ['type:home-decor'], ...more,
});
const products = [
  ...real.map((p) => ({ ...p, tags: (p.tags ?? []).filter((t) => t !== 'occasion:diwali' && t !== 'occasion:any') })),
  made('zero-available', 'Fixture none left', { price: 900, stock: 0, tags: ['type:home-decor', 'occasion:diwali'] }),
  made('zero-to-order', 'Fixture none left, made to order', { price: 700, stock: 0, status: 'made-to-order' }),
  ...(kind === 'all' ? [made('full-price', 'Fixture full price'), made('two-left', 'Fixture two left', { price: 300, stock: 2 })] : []),
];
const campaigns = [{ id: 'diwali-2099', name: 'Fixture Diwali', occasionTag: 'occasion:diwali', startISO: '2026-01-01T00:00+05:30', cutoffISO: '2099-10-20T23:59+05:30', endISO: '2099-10-29T23:59+05:30', bannerText: 'Fixture festival line' }];
const answers = { '/src/config/campaigns.mjs': `export const CAMPAIGNS = ${JSON.stringify(campaigns)};`, '/src/data/products.json': JSON.stringify(products) };
await build({
  root: process.cwd(), outDir: resolve(out), logLevel: 'error',
  vite: { plugins: [{
    name: 'switch-fixtures', enforce: 'pre',
    load(id) { const hit = Object.keys(answers).find((end) => id.replaceAll('\\', '/').endsWith(end)); return hit ? answers[hit] : null; },
    transform(code, id) {
      if (!/[\\/]src[\\/]config[\\/]settings\.mjs$/.test(id.split('?')[0])) return null;
      const with_ = code.replace(/^(\s*codes: )\[\],/m, "$1[{ code: 'SAMPLE30', percentOff: 30 }],");
      if (with_ === code) throw new Error('codes not found');
      return with_;
    },
  }] },
});
