// Writes public/_redirects from src/config/redirects.mjs (RT-1, LLD-01 section 6).
//   node scripts/gen-redirects.mjs            write the file (refuses an invalid rule list, exit 1)
//   node scripts/gen-redirects.mjs --check    print what would be written; exit 1 if the file on disk differs
// The generated file is a build output and is not committed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { redirects } from '../src/config/redirects.mjs';
import { checkRedirects, formatRedirects } from '../src/lib/redirects.mjs';

const target = fileURLToPath(new URL('../public/_redirects', import.meta.url));
const check = process.argv.includes('--check');

const errors = checkRedirects(redirects);
if (errors.length) {
  console.error('Redirect rules are not valid:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

const out = formatRedirects(redirects);
if (check) {
  process.stdout.write(out);
  if (!existsSync(target)) {
    console.log('(no public/_redirects on disk yet; it is generated at build)');
    process.exit(0);
  }
  if (readFileSync(target, 'utf8') !== out) {
    console.error('public/_redirects differs from src/config/redirects.mjs. Run: node scripts/gen-redirects.mjs');
    process.exit(1);
  }
  console.log('public/_redirects matches.');
} else {
  writeFileSync(target, out);
  console.log(`Wrote public/_redirects (${redirects.length} rule${redirects.length === 1 ? '' : 's'}).`);
}
