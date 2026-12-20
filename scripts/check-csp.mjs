// check-csp: fail if any inline <script> on any built page is not covered by the script-src of
// dist/_headers (VER-1 finding C1). Run after `npm run build`.
// Usage: node scripts/check-csp.mjs [distDir=dist]
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { htmlFiles, uncoveredScripts } from './csp-hashes.mjs';

function main() {
  const dist = resolve(process.argv[2] ?? 'dist');
  const headersFile = join(dist, '_headers');
  if (!existsSync(headersFile)) {
    console.error(`check-csp FAIL: ${headersFile} not found (run npm run build first)`);
    process.exit(1);
  }
  const headers = readFileSync(headersFile, 'utf8');
  const pages = htmlFiles(dist);
  const bad = [];
  for (const f of pages) {
    for (const s of uncoveredScripts(readFileSync(f, 'utf8'), headers)) bad.push(`${relative(dist, f)}: ${s.slice(0, 60).replace(/\s+/g, ' ')}...`);
  }
  if (bad.length) {
    console.error(`check-csp FAIL: ${bad.length} inline script(s) not allowed by the CSP:\n  ${bad.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`check-csp OK: every inline script on ${pages.length} pages is covered by the CSP.`);
}

const startedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (startedDirectly) main();
