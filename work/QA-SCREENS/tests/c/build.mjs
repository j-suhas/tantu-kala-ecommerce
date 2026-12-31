// node build.mjs <root of the shop> <name>: a build with everything open in <root>/uat/<name>, for slot 26.
import { spawnSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [root, name, id] = process.argv.slice(2);
const slot = Number(process.env.TK_UAT_SLOT ?? 26);
const site = `http://localhost:${4321 + slot * 10}`;
const api = `http://localhost:${8787 + slot * 10}/exec`;
copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'open.config.mjs'), join(root, 'uat-open.config.mjs'));
const run = (...a) => spawnSync(process.execPath, a, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', env: { ...process.env, PUBLIC_SITE_URL: site, PUBLIC_ORDER_WEBHOOK_URL: api, PUBLIC_API_URL: api, PUBLIC_BUILD_ID: id ?? '' } });
const b = run('node_modules/astro/astro.js', 'build', '--config', 'uat-open.config.mjs', '--outDir', `uat/${name}`);
if (b.status !== 0) { console.log(b.stdout.slice(-3000)); process.exit(1); }
console.log(b.stdout.split('\n').slice(-4).join('\n'));
run('scripts/csp-hashes.mjs', `uat/${name}`);
