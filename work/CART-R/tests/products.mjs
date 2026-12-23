import { readFileSync } from 'node:fs';
const raw = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
const list = Array.isArray(raw) ? raw : raw.products;
for (const x of list) console.log([x.slug, x.price, x.discountPercent ?? '-', x.stock ?? '-', x.status].join(' | '));
