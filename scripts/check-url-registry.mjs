// Every URL ever published must still work: built, or redirected (RT-1, LLD-01 section 6).
//   node scripts/check-url-registry.mjs [folder] [registry.json]   defaults: "dist", src/data/url-registry.json
// Exit 0 = all covered, 1 = some missing (listed), 2 = the folder does not exist, 3 = registry unreadable.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redirects } from '../src/config/redirects.mjs';
import { findMissingUrls, parseRedirects } from '../src/lib/redirects.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = resolve(process.argv[2] ?? join(root, 'dist'));

if (!existsSync(dist) || !statSync(dist).isDirectory()) {
  console.error(`"${dist}" not found: run npm run build first.`);
  process.exit(2);
}

const registryFile = resolve(process.argv[3] ?? join(root, 'src/data/url-registry.json'));
let paths;
try {
  const registry = JSON.parse(readFileSync(registryFile, 'utf8'));
  paths = registry.urls.map((u) => u.path);
  if (!paths.every((p) => typeof p === 'string')) throw new Error('every "urls" entry needs a string "path"');
} catch (err) {
  console.error(`cannot read ${registryFile}: ${err.message}`);
  process.exit(3);
}

const isBuilt = (p) => {
  const clean = p.split('?')[0].split('#')[0];
  const file = clean.endsWith('/') ? join(dist, clean, 'index.html') : join(dist, clean);
  return existsSync(file) && statSync(file).isFile();
};

// Only what the built site holds: a rule that never reached dist/ redirects nobody.
const rulesFile = join(dist, '_redirects');
const built = existsSync(rulesFile) ? parseRedirects(readFileSync(rulesFile, 'utf8')) : [];
const missing = findMissingUrls(paths, isBuilt, built);
if (missing.length) {
  console.error(`${missing.length} published URL(s) are neither built nor redirected:`);
  for (const p of missing) {
    console.error(`  ${p}`);
    if (redirects.some((r) => r.from === p)) {
      console.error('    src/config/redirects.mjs has a redirect for it, but dist/_redirects does not. Run: npm run build');
    }
  }
  process.exit(1);
}
console.log(`URL registry OK: ${paths.length} URLs, all built or redirected.`);
