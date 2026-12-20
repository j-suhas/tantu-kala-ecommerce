// Post-build step (VER-1 finding C1). Astro writes one small inline <script> on some pages; the
// shipped Content-Security-Policy has no 'unsafe-inline' for scripts, so the browser would block it.
// This finds every inline script in dist/**/*.html, hashes it (sha256) and adds the hashes to the
// script-src of dist/_headers. public/_headers stays the source and is never edited.
// Usage: node scripts/csp-hashes.mjs [distDir=dist]
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
// Data blocks are never executed, so the policy does not apply to them.
const DATA_TYPE = /\btype\s*=\s*["']?(application\/(ld\+)?json|importmap|speculationrules)/i;

/** Contents of every executable inline <script> (no src) in one HTML string. */
export function inlineScripts(html) {
  const out = [];
  for (const m of html.matchAll(SCRIPT_RE)) {
    if (/\bsrc\s*=/i.test(m[1]) || DATA_TYPE.test(m[1])) continue;
    out.push(m[2]);
  }
  return out;
}

/** CSP source expression for a script body, quotes included. */
export function hashOf(content) {
  return `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`;
}

/** Add hashes to the script-src of the Content-Security-Policy line. Idempotent; throws if there is none. */
export function addHashesToHeaders(headersText, hashes) {
  let found = false;
  const lines = headersText.split('\n').map((line) => {
    if (!/^\s*Content-Security-Policy:/i.test(line)) return line;
    return line.replace(/(script-src)([^;\r]*)/, (_all, name, rest) => {
      found = true;
      let value = rest;
      for (const h of new Set(hashes)) if (!value.split(/\s+/).includes(h)) value += ` ${h}`;
      return name + value;
    });
  });
  if (!found) throw new Error('csp-hashes: no script-src found in the Content-Security-Policy header');
  return lines.join('\n');
}

/** Inline script bodies on this page whose hash is not in the headers' script-src. */
export function uncoveredScripts(html, headersText) {
  const line = headersText.split('\n').find((l) => /^\s*Content-Security-Policy:/i.test(l)) ?? '';
  const allowed = new Set((/script-src([^;\r]*)/.exec(line)?.[1] ?? '').trim().split(/\s+/));
  return inlineScripts(html).filter((s) => !allowed.has(hashOf(s)));
}

/** Every .html file under dir. */
export function htmlFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlFiles(p));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function main() {
  const dist = resolve(process.argv[2] ?? 'dist');
  const hashes = htmlFiles(dist).flatMap((f) => inlineScripts(readFileSync(f, 'utf8')).map(hashOf));
  const file = join(dist, '_headers');
  writeFileSync(file, addHashesToHeaders(readFileSync(file, 'utf8'), hashes));
  console.log(`csp-hashes: ${new Set(hashes).size} distinct inline script hash(es) added to ${file}`);
}

const startedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (startedDirectly) main();
