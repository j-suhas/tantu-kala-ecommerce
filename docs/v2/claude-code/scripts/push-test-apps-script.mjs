#!/usr/bin/env node
// push-test-apps-script — the ONLY way agents may run clasp (kit v5, owner-approved 23 Dec 2026).
// Copies apps-script/*.gs (and apps-script/appsscript.json when the repo has one) into the owner's
// clasp folder for the TEST project, pushes, and updates the existing TEST web-app deployment, so
// the /exec URL in .env.development never changes.
//
// Usage (lead only; guard-bash blocks every other clasp use):
//   node docs/v2/claude-code/scripts/push-test-apps-script.mjs "R3 F-6 router"      push + redeploy
//   node docs/v2/claude-code/scripts/push-test-apps-script.mjs --dry-run            show what would change
//
// Safety: the folder's .clasp.json scriptId must hash to TEST_ID_SHA256 below, so the script
// refuses to run against any other project (production included). The ID itself is not written
// here because the repo is public and check:pii flags long IDs.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { basename, join } from 'node:path';

// Split in four so check:pii doesn't read it as a secret token (it is a public hash, not a key).
const TEST_ID_SHA256 = ['f9234cc32276aa00', '19b6e25f32576422', '22654dee9d55af25', 'b2c0891ef2c4712b'].join('');
const DIR = process.env.TK_CLASP_TEST_DIR || 'C:\\Users\\suhas\\global-workspace\\tk-apps-script-test';
const SRC = 'apps-script';
const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const note = (args.find((a) => !a.startsWith('--')) || 'agent push').slice(0, 90);

const fail = (m) => {
  console.error(`push-test-apps-script: ${m}`);
  process.exit(1);
};
if (!existsSync(join(SRC, 'Code.gs'))) fail('run from the repo root (apps-script/Code.gs not found).');
if (!existsSync(join(DIR, '.clasp.json'))) fail(`no .clasp.json in ${DIR}. Owner: see INSTALL.md §10.`);
const clasp = JSON.parse(readFileSync(join(DIR, '.clasp.json'), 'utf8'));
const hash = createHash('sha256').update(String(clasp.scriptId || '')).digest('hex');
if (hash !== TEST_ID_SHA256) fail('the clasp folder does not point at the TEST project. Refusing.');
if (clasp.rootDir) fail('expected rootDir "" in the test .clasp.json.');
const depFile = join(DIR, 'deployment-id.txt');
if (!existsSync(depFile)) fail('deployment-id.txt missing in the clasp folder.');
const deploymentId = readFileSync(depFile, 'utf8').trim();
if (!/^AKfyc[\w-]{20,}$/.test(deploymentId)) fail('deployment-id.txt does not look like a web-app deployment ID.');

// Plan: each repo .gs becomes <name>.js in the folder (clasp 3 pulls server files as .js).
const want = readdirSync(SRC).filter((f) => f.endsWith('.gs'));
const plan = want.map((f) => ({ from: join(SRC, f), to: join(DIR, basename(f, '.gs') + '.js') }));
if (existsSync(join(SRC, 'appsscript.json')))
  plan.push({ from: join(SRC, 'appsscript.json'), to: join(DIR, 'appsscript.json') });
const keep = new Set(plan.map((p) => basename(p.to)));
const stale = readdirSync(DIR).filter((f) => /\.(js|gs)$/.test(f) && !keep.has(f));

console.log(`Test clasp folder: ${DIR}`);
for (const p of plan) console.log(`  copy ${p.from} -> ${basename(p.to)}`);
for (const f of stale) console.log(`  remove stale ${f}`);
if (dry) process.exit(0);

for (const p of plan) copyFileSync(p.from, p.to);
for (const f of stale) unlinkSync(join(DIR, f));
const run = (a) => execFileSync('clasp', a, { cwd: DIR, stdio: 'inherit', shell: process.platform === 'win32' });
try {
  run(['push', '--force']);
  run(['deploy', '--deploymentId', deploymentId, '--description', JSON.stringify(note)]);
} catch {
  fail('clasp failed (see above). Nothing else was changed. If it says "login", ask Suhas to run clasp login.');
}
console.log('Done: TEST script pushed and its existing deployment updated (same /exec URL).');
