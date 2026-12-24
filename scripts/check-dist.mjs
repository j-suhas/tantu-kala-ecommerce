// Last step of `npm run build`: looks at what would go online. It fails when dist/ holds the build token, the
// address of an order script this build may not use, a phone number or email that is not one of the shop's
// public contacts, or sample data (THREATS R-43, R-47, R-49). It says what and where, never the value.
// Usage: node scripts/check-dist.mjs [distDir=dist]
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BuildStop, buildIdOf, commitOf, onCloudflare, orderAddresses, sameScript, scriptOf, settingsOnDisk } from './build-target.mjs';
import { publicContacts, scanText } from './ci/check-pii.mjs';
import { runStep } from './pull-site-data.mjs';

/** Stands in every text of src/data/fixtures/site-data.sample.json. */
export const SAMPLE_MARKER = 'tksampledata';
const BINARY = /\.(png|jpe?g|webp|gif|ico|avif|woff2?|ttf|otf|mp4|webm|pdf)$/i;
const GOOGLE_SCRIPT = /script\.google(?:usercontent)?\.com\.?(?::\d+)?\/+(?:macros|a)\/[^\s"'`<>]*/gi;

/** The text with the codes for single signs worked out: %2F, &#x2F;, &#47;, \u002F, \x2F and \/. */
function decoded(text) {
  const sign = (whole, hex, dec) => {
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0x20 && code < 0x7f ? String.fromCharCode(code) : whole;
  };
  let now = text;
  for (let i = 0; i < 3; i++) {
    const next = now
      .replaceAll('\\/', '/')
      .replace(/(?:%|\\u00|\\x)([2-7][0-9a-f])/gi, sign)
      .replace(/&#(?:x0*([2-7][0-9a-f])|0*(\d{2,3}));/gi, sign);
    if (next === now) break;
    now = next;
  }
  return now;
}

/**
 * The text without the commit of this build and the build ID made from it: both can hold ten digits that look
 * like a phone number. Only these two values, and only as whole words. An ID somebody typed in stays.
 */
function withoutCommit(text, commit) {
  if (!/^[0-9a-f]{40}$/i.test(commit)) return text;
  return text.replace(new RegExp(`(?<![\\w+])(?:${commit}|${buildIdOf({}, commit)})(?!\\w)`, 'gi'), '');
}

export function distProblems({ dist, env, files, commit = '', contacts = publicContacts() }) {
  const names = existsSync(dist)
    ? readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))
    : [];
  if (!names.length) return ['there is no built site to look at'];

  const { api, webhook } = orderAddresses(env, files);
  const allowed = [api, webhook].filter(Boolean);
  const wrong = [files.PUBLIC_API_URL, files.PUBLIC_ORDER_WEBHOOK_URL, env.PREVIEW_API_URL]
    .filter((url) => scriptOf(url) && !allowed.some((good) => sameScript(good, url)))
    .map(scriptOf);
  const tokens = [env.BUILD_TOKEN, env.PREVIEW_BUILD_TOKEN].filter(Boolean);
  const isSample = env.SITE_DATA_FIXTURE === '1' && !onCloudflare(env);

  const problems = [];
  for (const name of names) {
    const bytes = readFileSync(name);
    const bad = (what) => problems.push(`${relative(dist, name).replaceAll('\\', '/')}: ${what}`);
    if (tokens.some((token) => bytes.includes(token))) bad('holds the build token');
    if (BINARY.test(name)) continue;

    const text = bytes.toString('utf8');
    const plain = decoded(text);
    const lower = plain.toLowerCase();
    const isStranger = (url) => !allowed.some((good) => sameScript(good, url));
    if (wrong.some((id) => lower.includes(id)) || (plain.match(GOOGLE_SCRIPT) ?? []).some(isStranger)) {
      bad('holds the address of an order script this build may not use');
    }
    const personal = new Set(scanText(withoutCommit(text, commit), contacts).map((hit) => hit.rule));
    if (personal.has('phone')) bad('holds a phone number that is not a public contact of the shop');
    if (personal.has('email')) bad('holds an email address that is not a public contact of the shop');
    if (!isSample && lower.includes(SAMPLE_MARKER)) bad('holds sample data');
  }
  return problems;
}

function main() {
  const root = process.cwd();
  const problems = distProblems({ dist: resolve(process.argv[2] ?? 'dist'), env: process.env, files: settingsOnDisk(root), commit: commitOf(process.env, root) });
  if (problems.length) throw new BuildStop(`The built site must not go online:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  console.log('check-dist OK: no token, no wrong order address, no personal data, no sample data.');
}

const startedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (startedDirectly) await runStep(main);
