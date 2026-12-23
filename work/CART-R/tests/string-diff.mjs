// Compares the visible words of src/pages/cart.astro on release/r1 and now. Usage: node work/CART-R/tests/string-diff.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const before = execFileSync('git', ['show', 'release/r1:src/pages/cart.astro'], { encoding: 'utf8' });
const after = readFileSync('src/pages/cart.astro', 'utf8');
const words = (src) => {
  const body = src.split('---').slice(2).join('---').split('<style')[0].replace(/<script[\s\S]*?<\/script>/g, '');
  const text = body.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, '\n').replace(/\{[^}]*\}/g, ' ');
  return text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
};
const a = words(before);
const b = words(after);
const onlyBefore = a.filter((l) => !b.includes(l));
const onlyAfter = b.filter((l) => !a.includes(l));
console.log('lines before', a.length, 'after', b.length);
console.log('only before:', JSON.stringify(onlyBefore, null, 1));
console.log('only after:', JSON.stringify(onlyAfter, null, 1));
