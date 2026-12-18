// look tester: facts on the shop mockup against src/data/products.json.
// Run: node work/DZ-2c/tests/check-facts.mjs
import fs from 'node:fs';
const data = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const html = fs.readFileSync('docs/design/mockups/catalog-nav.html', 'utf8');
const dec = (s) => s.replace(/&amp;/g, '&');
const cards = [...html.matchAll(/<li><a class="card( out)?" href="#"><img src="([^"]+)"[^>]*alt="([^"]*)"><span class="body"><span class="name">([^<]*)<\/span>(?:<span class="price">([^<]*)<\/span>)?<span class="avail">([^<]*)<\/span>/g)]
  .map((m) => ({ out: !!m[1], img: m[2].split('/').pop(), alt: m[3], name: dec(m[4]), price: m[5] || null, avail: m[6] }));
console.log('cards on page:', cards.length, 'products in data:', data.length);
const norm = (n) => n.replace(' — ', ', ');
const byImg = new Map(data.map((p) => [p.image, p]));
let bad = 0;
const seen = new Set();
for (const c of cards) {
  const p = byImg.get(c.img);
  if (!p) { console.log('NO PRODUCT FOR IMAGE', c.img); bad++; continue; }
  seen.add(p.slug);
  const exists = fs.existsSync('public/images/products/' + c.img);
  const wantName = norm(p.name);
  const wantPrice = p.price ? '₹' + p.price : null;
  const issues = [];
  if (c.name !== wantName) issues.push(`name "${c.name}" vs "${wantName}"`);
  if (c.price !== wantPrice) issues.push(`price ${c.price} vs ${wantPrice}`);
  if (c.out !== (p.status !== 'available')) issues.push(`soldout ${c.out} vs status ${p.status}`);
  if (!exists) issues.push('image file missing');
  if (issues.length) { bad++; console.log('MISMATCH', p.slug, issues.join('; ')); }
}
console.log('products not shown:', data.filter((p) => !seen.has(p.slug)).map((p) => p.slug));
console.log('data order, status:', data.map((p) => p.status[0]).join(''));
console.log('page order, soldout:', cards.map((c) => (c.out ? 's' : 'a')).join(''));
console.log('mismatches:', bad);
const withDiscount = data.filter((p) => p.discountPercent).length;
console.log('products with discountPercent:', withDiscount, 'values', [...new Set(data.map((p) => p.discountPercent))]);
const tagCount = {};
for (const p of data) for (const t of p.tags) if (/^(type|occasion):/.test(t)) tagCount[t] = (tagCount[t] || 0) + 1;
console.log('tag counts:', JSON.stringify(tagCount));
const has = (p, t) => p.tags.includes(t);
console.log('jewellery AND raksha-bandhan:', data.filter((p) => has(p, 'type:jewellery') && has(p, 'occasion:raksha-bandhan')).length);
console.log('jewellery AND diwali:', data.filter((p) => has(p, 'type:jewellery') && has(p, 'occasion:diwali')).length);
console.log('gifts AND raksha-bandhan:', data.filter((p) => has(p, 'type:gifts-combos') && has(p, 'occasion:raksha-bandhan')).length);
console.log('rakhis AND jewellery:', data.filter((p) => has(p, 'type:rakhis') && has(p, 'type:jewellery')).length);
console.log('any occasion tag:', data.filter((p) => has(p, 'occasion:any')).length);
console.log('no occasion tag:', data.filter((p) => !p.tags.some((t) => t.startsWith('occasion:'))).length);
console.log('prices:', data.map((p) => p.price).join(','));
// chips on the page
const chips = [...html.matchAll(/<a class="chip( off)?" href="[^"]*"[^>]*>([^<]*)<span class="n">(\d+)<\/span>/g)].map((m) => `${dec(m[2]).trim()}=${m[3]}${m[1] ? '(off)' : ''}`);
console.log('chips (both states):', chips.join(' | '));
