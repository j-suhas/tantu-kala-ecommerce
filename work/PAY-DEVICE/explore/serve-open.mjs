// Slot 21: builds the site with /pay/ and /order-status/ open and serves it with the real Content-Security-Policy. TK_REUSE=1: the last build.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, request as ask } from 'node:http';
import { serveBuiltSite } from '../../../scripts/uat/built-site.mjs';
import { slotFrom } from '../../../scripts/uat/slot.mjs';

const slot = slotFrom(process.env.TK_UAT_SLOT ?? 21);
const port = 4321 + slot * 10;
const fake = `http://localhost:${8787 + slot * 10}`;
const out = `uat/pay-device-${slot}`;
if (!process.env.TK_REUSE || !existsSync(out)) {
  const build = spawnSync(process.execPath, ['node_modules/astro/astro.js', 'build', '--config', 'work/PAY-DEVICE/explore/astro.open.config.mjs', '--outDir', out], {
    env: { ...process.env, PUBLIC_SITE_URL: `http://localhost:${port}`, PUBLIC_ORDER_WEBHOOK_URL: `${fake}/exec`, PUBLIC_API_URL: `${fake}/exec` },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (build.status !== 0) process.exit(1);
  spawnSync(process.execPath, ['scripts/csp-hashes.mjs', out], { stdio: 'inherit' });
}
await serveBuiltSite({ dir: `${process.cwd()}/${out}`, webhookUrl: `${fake}/exec`, port: port + 1, host: '127.0.0.1' });
const policy = /Content-Security-Policy: (.*)/.exec(readFileSync(`${out}/_headers`, 'utf8'))[1]
  .replace('connect-src ', `connect-src ${fake} `).replace('; upgrade-insecure-requests', ''); // only for this computer
createServer((req, res) => {
  const inner = ask({ host: '127.0.0.1', port: port + 1, path: req.url, method: req.method, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, { ...r.headers, 'content-security-policy': policy });
    r.pipe(res);
  });
  inner.on('error', () => res.destroy());
  req.pipe(inner);
}).listen(port, '127.0.0.1', () => console.log('ready'));
