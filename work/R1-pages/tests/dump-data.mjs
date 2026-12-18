// Compact dump of products.json for fact checks. Run: node work/R1-pages/tests/dump-data.mjs
import fs from 'node:fs';
const p = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const list = Array.isArray(p) ? p : p.products;
for (const x of list) {
  console.log([x.slug, JSON.stringify(x.name), x.price, x.status, x.discountPercent, (x.tags || []).join('|'), x.image || (x.images && x.images.length) || '', x.pieces || ''].join(' ; '));
}
console.log('keys of first:', Object.keys(list[0]).join(','));
