// Builds the site with the request form open and serves it together with the local fake order script.
// TK_UAT_SLOT, normally 29: site 4611, fake 9077. TK_REUSE=1 serves the last build. The headers of public/_headers are sent too, so that
// the page runs under the real Content-Security-Policy (R-53).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, request as ask } from 'node:http';
import { join } from 'node:path';
import { createFake } from '../../../scripts/uat/fake-apps-script.mjs';
import { serveBuiltSite } from '../../../scripts/uat/built-site.mjs';
import { slotFrom } from '../../../scripts/uat/slot.mjs';

const root = process.cwd();
const slot = slotFrom(process.env.TK_UAT_SLOT ?? 29);
const port = 4321 + slot * 10;
const fakePort = 8787 + slot * 10;
const api = `http://localhost:${fakePort}/exec`;
const fake = createFake({ root, siteUrl: `http://localhost:${port}`, slot, offline: true });
await fake.listen(fakePort, '127.0.0.1');

const out = `uat/l4-1-${slot}`;
if (!process.env.TK_REUSE || !existsSync(join(root, out))) {
  const build = spawnSync(
    process.execPath,
    [join(root, 'node_modules/astro/astro.js'), 'build', '--config', 'work/L4-1/e2e-proposed/astro.open.config.mjs', '--outDir', out],
    {
      env: { ...process.env, PUBLIC_SITE_URL: `http://localhost:${port}`, PUBLIC_ORDER_WEBHOOK_URL: api, PUBLIC_API_URL: process.env.TK_NO_ADDRESS ? '' : api },
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  if (build.status !== 0) process.exit(1);
  // The loader hash that a real build adds to the policy.
  spawnSync(process.execPath, ['scripts/csp-hashes.mjs', out], { stdio: 'inherit' });
}
await serveBuiltSite({ dir: join(root, out), webhookUrl: api, port: port + 1, host: '127.0.0.1' });

const policy = /Content-Security-Policy: (.*)/.exec(readFileSync(join(root, out, '_headers'), 'utf8'))[1]
  // Only for this computer: the fake script is another address, and WebKit would ask for https.
  .replace('connect-src ', `connect-src http://localhost:${fakePort} `)
  .replace('; upgrade-insecure-requests', '');
createServer((req, res) => {
  const inner = ask({ host: '127.0.0.1', port: port + 1, path: req.url, method: req.method, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, { ...r.headers, 'content-security-policy': policy });
    r.pipe(res);
  });
  inner.on('error', () => res.destroy());
  req.pipe(inner);
}).listen(port, '127.0.0.1', () => console.log('ready'));
