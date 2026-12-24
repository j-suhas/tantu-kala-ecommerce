// Content check (F-2; CAT-1, CAT-4, NFR-6). Reads products (and collections if the config exists),
// runs the pure checks in src/lib/content.ts, prints the audit report and saves it to
// node_modules/.cache/tantu-kala/content-audit.md (never into dist/, which is public).
//
//   node scripts/validate-content.mjs            legacy (untagged) products are WARNINGS, exit 0
//   node scripts/validate-content.mjs --strict   every error fails, exit 1 (the build and check:content use this)
//
// Needs a Node that runs .ts files directly (Node 22.18+ / 23.6+).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Check Node before importing the .ts file (needs 22.18 or newer).
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`validate-content needs Node 22.18 or newer, you have ${process.versions.node}`);
  process.exit(2);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const strict = process.argv.includes('--strict');

const { taxonomy } = await import(pathToFileURL(resolve(root, 'src/config/taxonomy.mjs')).href);
const { auditProducts, validateCollections, validateProducts } = await import(
  pathToFileURL(resolve(root, 'src/lib/content.ts')).href
);
const { findJsonProblem } = await import(pathToFileURL(resolve(root, 'src/lib/content-json.ts')).href);

const text = readFileSync(resolve(root, 'src/data/products.json'), 'utf8');
const broken = findJsonProblem(text);
if (broken) {
  console.error(`Content check FAILED. Fix this first:\n${broken}`);
  process.exit(1);
}
const products = JSON.parse(text);
// Entries that are not products are reported by validateProducts and skipped by everything else.
const list = (Array.isArray(products) ? products : []).filter((p) => p && typeof p === 'object');
const imageDir = resolve(root, 'public/images/products');
// Exact, case-sensitive file names (Linux hosting is case-sensitive; Windows existsSync is not).
const imageFiles = new Set(
  readdirSync(imageDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name),
);
const imageExists = (file) => imageFiles.has(file);

let errors = validateProducts(products, taxonomy, imageExists);

const collectionsFile = resolve(root, 'src/config/collections.mjs');
if (existsSync(collectionsFile)) {
  const mod = await import(pathToFileURL(collectionsFile).href);
  const noTypesYet = !list.some(
    (p) => Array.isArray(p.tags) && p.tags.some((t) => typeof t === 'string' && t.startsWith('type:')),
  );
  // Before C-1 tags the products, every collection would "match nothing": treat as legacy warnings.
  const found = validateCollections(mod.collections ?? mod.default ?? [], list).map((e) => ({
    ...e,
    legacy: noTypesYet,
  }));
  errors = errors.concat(found);
}

const campaignFile = resolve(root, 'src/config/campaigns.mjs');
const { campaignProblems } = await import(pathToFileURL(resolve(root, 'src/lib/campaign.ts')).href);
const { hiddenFestivalNotices } = await import(pathToFileURL(resolve(root, 'src/components/campaign/pieces.ts')).href);
// Not errors: the site simply leaves such a festival out, and the owner should know why.
let notices = [];
try {
  const { CAMPAIGNS } = await import(pathToFileURL(campaignFile).href);
  notices = hiddenFestivalNotices(CAMPAIGNS, list, Date.now());
  errors = errors.concat(campaignProblems(CAMPAIGNS, { occasions: taxonomy.occasions }).map((message) => ({ message })));
} catch (error) {
  errors.push({
    message: `src/config/campaigns.mjs cannot be read. Look for a missing comma, a bracket that is not closed, or an apostrophe inside '...' text (write "Mother's Day" in double quotes). Details: ${error.message}`,
  });
}
// The whole file, comments too: it sits in a public repository (THREATS R-21).
if (/revenue[\s_-]*target/i.test(readFileSync(campaignFile, 'utf8'))) {
  errors.push({ message: 'src/config/campaigns.mjs mentions a revenue target. This file is public: take it out.' });
}

const { seasonErrors } = await import('./check-season.mjs');
errors = errors.concat(await seasonErrors(root, list, taxonomy.occasions));

const settingsFile = 'src/config/settings.mjs';
const { checkSettings } = await import(pathToFileURL(resolve(root, 'src/lib/settings-schema.ts')).href);
try {
  const { SETTINGS } = await import(pathToFileURL(resolve(root, settingsFile)).href);
  const checked = checkSettings(SETTINGS);
  if (!checked.ok) errors = errors.concat(checked.problems.map((message) => ({ message: `${settingsFile}: ${message}` })));
} catch (error) {
  errors.push({
    message: `${settingsFile} cannot be read. Look for a missing comma, a bracket that is not closed, or an apostrophe inside '...' text. Details: ${error.message}`,
  });
}

const failures = strict ? errors : errors.filter((e) => !e.legacy);
const legacy = strict ? [] : errors.filter((e) => e.legacy);
const warnings = auditProducts(products, taxonomy);

const lines = ['# Content audit', '', `Products: ${list.length}. Mode: ${strict ? 'strict' : 'default'}.`, ''];
if (legacy.length) {
  lines.push(`## Legacy products, not yet tagged (${legacy.length}, warnings in default mode)`, '');
  lines.push(...legacy.map((e) => `- ${e.message}`), '');
}
const byRule = {};
for (const w of warnings) (byRule[w.rule] ??= []).push(w);
lines.push(`## Audit warnings (${warnings.length})`, '');
for (const [rule, list] of Object.entries(byRule)) {
  lines.push(`### ${rule} (${list.length})`, ...list.map((w) => `- ${w.message}`), '');
}
// Errors go last, so the reason for a stopped build is the last thing on the screen.
lines.push(`## Errors (${failures.length})`, '', ...(failures.length ? failures.map((e) => `- ${e.message}`) : ['None.']), '');
const report = lines.join('\n');

const out = resolve(root, 'node_modules/.cache/tantu-kala/content-audit.md');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, report);

console.log(`Report saved to ${out}`);
console.log(report);
for (const notice of notices) console.log(`NOTICE: ${notice}`);
if (failures.length) {
  const untagged = failures.some((e) => e.legacy);
  console.error(
    `Content check FAILED: ${failures.length} error(s), listed just above.` +
      (untagged ? ' Every product needs a type: tag, such as "type:rakhis".' : ''),
  );
  process.exit(1);
}
if (legacy.length) {
  console.log(`\nOK with warnings: ${legacy.length} product(s) not tagged yet (task C-1 adds tags; --strict fails on them).`);
} else {
  console.log('\nContent check passed.');
}
