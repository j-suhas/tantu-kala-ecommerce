// Every URL ever published must still work: built, or redirected (RT-1, LLD-01 section 6).
//   node scripts/check-url-registry.mjs [folder]   folder defaults to "dist"
// Exit 0 = all covered, 1 = some missing (listed), 2 = the folder does not exist.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redirects } from '../src/config/redirects.mjs';
import { findMissingUrls } from '../src/lib/redirects.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = resolve(process.argv[2] ?? join(root, 'dist'));

if (!existsSync(dist) || !statSync(dist).isDirectory()) {
  console.error(`"${dist}" not found: run npm run build first.`);
  process.exit(2);
}

const registry = JSON.parse(readFileSync(join(root, 'src/data/url-registry.json'), 'utf8'));
const paths = registry.urls.map((u) => u.path);

const isBuilt = (p) => {
  const clean = p.split('?')[0].split('#')[0];
  const file = clean.endsWith('/') ? join(dist, clean, 'index.html') : join(dist, clean);
  return existsSync(file) && statSync(file).isFile();
};

const missing = findMissingUrls(paths, isBuilt, redirects);
if (missing.length) {
  console.error(`${missing.length} published URL(s) are neither built nor redirected:`);
  for (const p of missing) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`URL registry OK: ${paths.length} URLs, all built or redirected.`);
