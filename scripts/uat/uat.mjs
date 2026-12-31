#!/usr/bin/env node
// One command to try Tantu Kala locally like a customer and like the owner (kit v4).
//
//   npm run uat              site + local fake Apps Script (the real script; orders and emails stay on
//                            this computer — see the "local test sheet" link)
//   npm run uat:sheet        site only; orders go to the TEST Google Sheet configured in
//                            .env.development (PUBLIC_ORDER_WEBHOOK_URL must be the TEST deployment)
//   npm run uat:reset        clear the local test sheet and outbox
//   node scripts/uat/uat.mjs --ci        for Playwright/agents: no banner, no browser
//   TK_UAT_SLOT=2 ...                    ports 4341/8807 and data in uat/local-2/, so parallel
//                                        test agents and test workers never collide
//   npm run uat:phone        for your phone on the same Wi-Fi: builds the site once and serves only
//                            the built files (THREATS R-60), with the same local fake sheet. Run it
//                            again to see a change. Not available with the Google Sheet backend.
//                            TK_UAT_LAN=<address> picks the network address.
//   CI=1 (browser tests)     serves the built site too: no compiling while tests run, and it is
//                            what ships. Without CI and --phone: the development server.
//
// Test-only tooling: nothing here is imported by src/, so it never ships (rule 4).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { createFake, resetData } from './fake-apps-script.mjs';
import { slotFrom } from './slot.mjs';
import { serveBuiltSite } from './built-site.mjs';

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const root = process.cwd();
if (!existsSync(join(root, 'apps-script', 'Code.gs'))) {
  console.error('Run from the Tantu Kala repo root.');
  process.exit(1);
}
let slot;
try {
  slot = slotFrom(process.env.TK_UAT_SLOT);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const sitePort = 4321 + slot * 10;
const fakePort = 8787 + slot * 10;
const backend = val('--backend', 'local');
const ci = has('--ci');
const phone = has('--phone');
const lanIp = phone
  ? process.env.TK_UAT_LAN ||
    Object.values(networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal)?.address
  : null;
// Where the phone-facing servers listen. Without TK_UAT_LAN: every interface, as before.
const listenOn = phone ? process.env.TK_UAT_LAN || '0.0.0.0' : '127.0.0.1';
if (phone && !lanIp) {
  console.error('No Wi-Fi/LAN address found; connect to Wi-Fi or run without --phone.');
  process.exit(1);
}
const host = lanIp ?? 'localhost';
const siteUrl = `http://${host}:${sitePort}`;

if (has('--reset')) {
  resetData(root, slot);
  try {
    await fetch(`http://127.0.0.1:${fakePort}/__reset`, { method: 'POST', signal: AbortSignal.timeout(1000) });
  } catch {
    /* fake not running: the files are gone, that's enough */
  }
  console.log('Local test sheet and outbox cleared.');
  process.exit(0);
}
if (!['local', 'sheet'].includes(backend)) {
  console.error('--backend must be "local" or "sheet"');
  process.exit(1);
}
if (phone && backend !== 'local') {
  console.error('--phone works with the local fake sheet only: it serves a production build, which would use the live order script.');
  process.exit(1);
}

let fake = null;
const env = { ...process.env, PUBLIC_SITE_URL: siteUrl };
// The UPI ID on the pay screen is the real one: every page of a test run by hand says that nothing here is real.
if (!ci) env.PUBLIC_PREVIEW = '1';
if (backend === 'local') {
  fake = createFake({ root, siteUrl, slot });
  await fake.listen(fakePort, listenOn);
  env.PUBLIC_ORDER_WEBHOOK_URL = `http://${host}:${fakePort}/exec`; // CLI env beats .env files
  env.PUBLIC_API_URL = env.PUBLIC_ORDER_WEBHOOK_URL; // the new checkout; the local fake answers both
}

const astro = join(root, 'node_modules', 'astro', 'astro.js');
if (!existsSync(astro)) {
  console.error('node_modules is missing: run "npm ci" first.');
  process.exit(1);
}

// No settings or reviews left from an earlier build of the site: the committed ones count here. With
// SITE_DATA_FIXTURE=1 it is the sample data. Never asks the Google Sheet.
const data = spawnSync(process.execPath, ['scripts/pull-site-data.mjs', '--no-sheet'], { stdio: ci ? ['ignore', 'ignore', 'inherit'] : 'inherit' });
if (data.status !== 0) process.exit(1);

// Built files instead of `astro dev`: phone testing opens the site to the whole network (R-60), and CI
// runs several sites at once. The build goes to uat/ (git-ignored), not dist/, so a local test address
// can never be deployed.
async function buildAndServe() {
  const out = `uat/${slot ? `site-${slot}` : 'site'}`;
  if (!ci) console.log('Building the site...');
  const build = spawnSync(process.execPath, [astro, 'build', '--outDir', out], {
    env,
    stdio: ci ? ['ignore', 'ignore', 'inherit'] : 'inherit',
  });
  try {
    if (build.status !== 0) throw new Error('Not serving: the site did not build.');
    // Refuses a build that would send orders anywhere but the local fake.
    return await serveBuiltSite({ dir: join(root, out), webhookUrl: env.PUBLIC_ORDER_WEBHOOK_URL, port: sitePort, host: listenOn });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

let child = null;
let built = null;
if (phone || (process.env.CI && backend === 'local')) built = await buildAndServe();
else {
  // A slot other than the default gets its own Vite cache: two servers may share this folder.
  const ownCache = slot > 0;
  child = spawn(
    process.execPath,
    [astro, 'dev', '--port', String(sitePort), ...(ownCache ? ['--config', 'scripts/uat/astro.slot.config.mjs'] : [])],
    {
      env: ownCache ? { ...env, TK_VITE_CACHE: `node_modules/.vite-slot-${slot}` } : env,
      stdio: ci ? ['ignore', 'inherit', 'inherit'] : 'inherit',
    },
  );
}

const latestUat = () => {
  const work = join(root, 'work');
  if (!existsSync(work)) return null;
  const files = readdirSync(work)
    .filter((d) => d.startsWith('release-') && existsSync(join(work, d, 'UAT.md')))
    .map((d) => join('work', d, 'UAT.md'))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    // A fresh checkout gives all files the same time, so the current release stands here by name: change it with the next one.
    .sort((a, b) => Number(b.includes('release-launch')) - Number(a.includes('release-launch')));
  return files[0] ?? null;
};
if (!ci) {
  const uat = latestUat();
  const lines = [
    '',
    '  Tantu Kala — local test run',
    `  Site:              ${siteUrl}${phone ? '   ← open this on your phone (same Wi-Fi; allow Node in Windows Firewall if asked)' : ''}`,
    backend === 'local'
      ? `  Local test sheet:  http://${host}:${fakePort}/   (orders + owner emails, nothing leaves this PC)`
      : '  Orders go to:      the TEST Google Sheet in .env.development — check the Sheet and your test inbox',
    uat ? `  What to test:      ${uat}` : '  What to test:      the checklist in the release PR',
    '  Stop:              Ctrl+C',
    '',
  ];
  setTimeout(() => console.log(lines.join('\n')), 2500);
}

const stop = async (code = 0) => {
  child?.kill();
  built?.close();
  if (fake) await fake.close().catch(() => {});
  process.exit(code);
};
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
child?.on('exit', (code) => stop(code ?? 0));
