// check-csp: fail if any inline <script> on any built page is not covered by the script-src of
// dist/_headers (VER-1 finding C1). Also fails when the number of different inline scripts changes, or
// the CSP line gets too long for Cloudflare (R2-HARDEN). The last step of `npm run build`.
// Usage: node scripts/check-csp.mjs [distDir=dist]
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { htmlFiles, inlineScripts, uncoveredScripts } from './csp-hashes.mjs';

// Today the only inline script is Astro's small loader for the shop filter.
export const EXPECTED_INLINE_HASHES = 1;
// Cloudflare limits a _headers line to about 2,000 characters; this leaves a margin.
export const MAX_CSP_LINE = 1900;

/** Problems with the inline script bodies of the whole site and the CSP line of its _headers. */
export function limitProblems(scripts, headersText) {
  const problems = [];
  const distinct = new Set(scripts).size;
  if (distinct !== EXPECTED_INLINE_HASHES) {
    problems.push(
      `The number of different inline scripts changed: found ${distinct}, expected ${EXPECTED_INLINE_HASHES}. ` +
        'If you meant to add or remove one, change EXPECTED_INLINE_HASHES in scripts/check-csp.mjs and tests/unit/check-csp.test.ts ' +
        'and ask for a security review. If not, find the new <script> and move it into a .js file.',
    );
  }
  for (const line of headersText.split(/\r?\n/)) {
    if (/^\s*Content-Security-Policy:/i.test(line) && line.length > MAX_CSP_LINE) {
      problems.push(
        `The Content-Security-Policy line in _headers is ${line.length} characters; the limit is ${MAX_CSP_LINE}. ` +
          'Cloudflare may drop a longer line. Use fewer inline scripts or allowed addresses; do not raise the limit.',
      );
    }
  }
  return problems;
}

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
  const scripts = [];
  for (const f of pages) {
    const html = readFileSync(f, 'utf8');
    scripts.push(...inlineScripts(html));
    for (const s of uncoveredScripts(html, headers)) bad.push(`${relative(dist, f)}: ${s.slice(0, 60).replace(/\s+/g, ' ')}...`);
  }
  const problems = limitProblems(scripts, headers);
  if (bad.length) problems.unshift(`${bad.length} inline script(s) not allowed by the CSP:\n  ${bad.join('\n  ')}`);
  if (problems.length) {
    console.error(`check-csp FAIL: ${problems.join('\ncheck-csp FAIL: ')}`);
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
