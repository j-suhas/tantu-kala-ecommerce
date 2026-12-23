// Device tester: image loading attributes and file sizes in dist/
import { readFileSync, readdirSync, statSync } from 'node:fs';
for (const p of ['shop/index.html', 'shop/rakhis/index.html', 'index.html', 'products/evil-eye-flower-rakhi-blue/index.html', 'occasions/raksha-bandhan/index.html']) {
  const h = readFileSync('dist/' + p, 'utf8');
  const imgs = h.match(/<img [^>]*>/g) ?? [];
  const c = {};
  for (const i of imgs) {
    const l = (i.match(/loading="(\w+)"/) ?? [, 'none'])[1];
    const fp = (i.match(/fetchpriority="(\w+)"/) ?? [, ''])[1];
    const k = `${l}${fp ? ' fp:' + fp : ''}${/srcset=/.test(i) ? ' srcset' : ''}`;
    c[k] = (c[k] ?? 0) + 1;
  }
  console.log(p, imgs.length, JSON.stringify(c), (h.match(/rel="preload"/g) ?? []).length + ' preload');
}
const dir = 'dist/images/products';
const files = readdirSync(dir);
const w = files.filter((f) => f.endsWith('.webp')).map((f) => statSync(dir + '/' + f).size);
const j = files.filter((f) => f.endsWith('.jpg')).map((f) => statSync(dir + '/' + f).size);
const stat = (a) => `n=${a.length} min=${Math.min(...a)} max=${Math.max(...a)} avg=${Math.round(a.reduce((x, y) => x + y, 0) / a.length)}`;
console.log('webp', stat(w));
console.log('jpg', stat(j));
