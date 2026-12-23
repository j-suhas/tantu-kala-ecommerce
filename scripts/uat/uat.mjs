#!/usr/bin/env node
// One command to try Tantu Kala locally like a customer and like the owner (kit v4).
//
//   npm run uat              site + local fake Apps Script (real Code.gs; orders and emails stay on
//                            this computer — see the "local test sheet" link)
//   npm run uat:sheet        site only; orders go to the TEST Google Sheet configured in
//                            .env.development (PUBLIC_ORDER_WEBHOOK_URL must be the TEST deployment)
//   npm run uat:reset        clear the local test sheet and outbox
//   node scripts/uat/uat.mjs --ci        for Playwright/agents: no banner, no browser
//   TK_UAT_SLOT=2 ...                    ports 4341/8807 and data in uat/local-2/, so parallel
//                                        test agents never collide
//   --offline                            skip the India Post pincode lookup in the fake
//   npm run uat:phone        same as uat, reachable from your phone on the same Wi-Fi
//
// Test-only tooling: nothing here is imported by src/, so it never ships (rule 4).
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { createFake, resetData } from './fake-apps-script.mjs';

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const root = process.cwd();
if (!existsSync(join(root, 'apps-script', 'Code.gs'))) {
  console.error('Run from the Tantu Kala repo root.');
  process.exit(1);
}
const slot = Math.max(0, Math.min(9, Number(process.env.TK_UAT_SLOT ?? 0) || 0));
const sitePort = 4321 + slot * 10;
const fakePort = 8787 + slot * 10;
const backend = val('--backend', 'local');
const ci = has('--ci');
const phone = has('--phone');
const lanIp = phone
  ? Object.values(networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal)?.address
  : null;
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

let fake = null;
const env = { ...process.env, PUBLIC_SITE_URL: siteUrl };
if (backend === 'local') {
  fake = createFake({ root, siteUrl, slot, offline: has('--offline') });
  await fake.listen(fakePort, phone ? '0.0.0.0' : '127.0.0.1');
  env.PUBLIC_ORDER_WEBHOOK_URL = `http://${host}:${fakePort}/exec`; // CLI env beats .env files
}

const astro = join(root, 'node_modules', 'astro', 'astro.js');
if (!existsSync(astro)) {
  console.error('node_modules is missing: run "npm ci" first.');
  process.exit(1);
}
const child = spawn(process.execPath, [astro, 'dev', '--port', String(sitePort), ...(phone ? ['--host'] : [])], {
  env,
  stdio: ci ? ['ignore', 'inherit', 'inherit'] : 'inherit',
});

const latestUat = () => {
  const work = join(root, 'work');
  if (!existsSync(work)) return null;
  const files = readdirSync(work)
    .filter((d) => d.startsWith('release-') && existsSync(join(work, d, 'UAT.md')))
    .map((d) => join('work', d, 'UAT.md'))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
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
  child.kill();
  if (fake) await fake.close().catch(() => {});
  process.exit(code);
};
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
child.on('exit', (code) => stop(code ?? 0));
