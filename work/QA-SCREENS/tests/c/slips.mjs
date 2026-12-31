// node slips.mjs <throwaway shop>: slips a person makes in the product file of the copy, and what npm run check:content says.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const T = process.argv[2]; const f = join(T, 'src/data/products.json'); const good = readFileSync(f, 'utf8');
const S = {
  'comma forgotten between two products': (t) => t.replace(/\},\n(\s*)\{/, '}\n$1{'),
  'comma after the last product': (t) => t.replace(/\}\s*\]\s*$/, '},\n]\n'),
  'curly quotes': (t) => t.replace('"Example Blue Flower Rakhi"', '“Example Blue Flower Rakhi”'),
  'price in quotes with the sign': (t) => t.replace('"price": 149', '"price": ₹149'),
  'price 1,499': (t) => t.replace('"price": 149', '"price": 1,499'),
  'discount 10%': (t) => t.replace('"price": 149', '"price": 149, "discountPercent": 10%'),
  'price 149.50': (t) => t.replace('"price": 149', '"price": 149.50'),
  'price 0': (t) => t.replace('"price": 149', '"price": 0'),
  'photo with capitals': (t) => t.replace('"image": "example-blue-flower-rakhi.jpg"', '"image": "Example-Blue-Flower-Rakhi.jpg"'),
  'status Sold Out': (t) => t.replace('"status": "available"', '"status": "Sold Out"'),
  'slug with a space': (t) => t.replace('"slug": "example-blue-flower-rakhi"', '"slug": "Example Blue"'),
  'pasted behind the list': (t) => t.trimEnd() + ',\n{ "slug": "new-one" }\n',
  'smart apostrophe and emoji in the name': (t) => t.replace('Example Blue Flower Rakhi', 'Maa’s 💙 Rakhi'),
  'same product pasted twice': (t) => { const p = JSON.parse(t); return JSON.stringify([...p, p.at(-1)], null, 2); },
  'a product deleted': (t) => JSON.stringify(JSON.parse(t).slice(1), null, 2),
  'price 1e3': (t) => t.replace('"price": 149', '"price": 1e3'),
  'stock "5"': (t) => t.replace('"price": 149', '"price": 149, "stock": "5"'),
  'stock -1': (t) => t.replace('"price": 149', '"price": 149, "stock": -1'),
  'price twice': (t) => t.replace('"price": 149', '"price": 149, "price": 199'),
  'discount 100': (t) => t.replace('"price": 149', '"price": 149, "discountPercent": 100'),
};
for (const [name, slip] of Object.entries(S)) {
  const bad = slip(good); if (bad === good) { console.log('NOT CHANGED', name); continue; }
  writeFileSync(f, bad); const r = spawnSync(process.execPath, ['scripts/validate-content.mjs', '--strict'], { cwd: T, encoding: 'utf8' });
  const out = (r.stdout + r.stderr); const e = out.slice(Math.max(0, out.indexOf('## Errors'))).split('\n').filter((l) => /^- |line|error/i.test(l)).slice(0, 2);
  console.log(`${r.status ? 'stops' : 'PASSES'} | ${name} | ${r.status ? e.join(' // ').slice(0, 330) : ''}`);
}
writeFileSync(f, good);
