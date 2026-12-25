// Every URL ever published must still work: built, or redirected (RT-1, LLD-01 section 6).
// "Published" is the list in url-registry.json, and what the published branches held: origin/main (the live
// shop), origin/v2 and the branch a pull request goes into (GITHUB_BASE_REF, set by GitHub). So a piece
// that nobody added to the list is still known.
//   node scripts/check-url-registry.mjs [folder] [registry.json]   defaults: "dist", src/data/url-registry.json
// Exit 0 = all covered, 1 = some missing (listed), 2 = the folder does not exist, 3 = registry unreadable.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redirects } from '../src/config/redirects.mjs';
import { explainMissing, findMissingUrls, parseRedirects, publishedPaths } from '../src/lib/redirects.mjs';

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

// Read from git, never from the folder that is being checked. Without a branch here there is nothing to read.
function fromBranch(ref, file) {
  try {
    return execFileSync('git', ['cat-file', 'blob', `${ref}:${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return undefined;
  }
}

const base = process.env.GITHUB_BASE_REF;
const compared = [];
const known = new Set(paths);
for (const ref of new Set([...(base ? [`origin/${base}`] : []), 'origin/v2', 'origin/main'])) {
  const products = fromBranch(ref, 'src/data/products.json');
  if (products === undefined) continue;
  const shop = fromBranch(ref, 'src/pages/shop/[type].astro') !== undefined;
  try {
    for (const p of publishedPaths(JSON.parse(products), { shop })) known.add(p);
    const listed = fromBranch(ref, 'src/data/url-registry.json');
    if (listed !== undefined) for (const u of JSON.parse(listed).urls) known.add(u.path);
    compared.push(ref);
  } catch (err) {
    console.log(`Note: cannot read the files of ${ref}, so it is left out: ${err.message}`);
  }
}
paths = [...known];
console.log(
  compared.length
    ? `Compared with url-registry.json and with what ${compared.join(', ')} publishes.`
    : 'Looked at url-registry.json only: git has no published version here to compare with.',
);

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
    console.error(`    ${explainMissing(p)}`);
    if (redirects.some((r) => r.from === p)) {
      console.error('    src/config/redirects.mjs has a redirect for it, but dist/_redirects does not. Run: npm run build');
    }
  }
  process.exit(1);
}
console.log(`URL registry OK: ${paths.length} URLs, all built or redirected.`);
