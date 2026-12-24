// Builds the site once for 'site' and once for 'whatsapp', and serves both with one local fake order script.
// Slot 25: 'site' on 4571, 'whatsapp' on 4572, the fake on 9037. TK_REUSE=1 serves the last builds.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createFake } from '../../../scripts/uat/fake-apps-script.mjs';
import { serveBuiltSite } from '../../../scripts/uat/built-site.mjs';
import { slotFrom } from '../../../scripts/uat/slot.mjs';

const root = process.cwd();
const slot = slotFrom(process.env.TK_UAT_SLOT ?? 25);
const port = 4321 + slot * 10;
const fakePort = 8787 + slot * 10;
const api = `http://localhost:${fakePort}/exec`;
const fake = createFake({ root, siteUrl: `http://localhost:${port}`, slot, offline: true });
await fake.listen(fakePort, '127.0.0.1');

for (const [mode, at] of [['whatsapp', port + 1], ['site', port]]) {
  const out = `uat/l3-1-${slot}-${mode}`;
  if (!process.env.TK_REUSE || !existsSync(join(root, out))) {
    const build = spawnSync(
      process.execPath,
      [join(root, 'node_modules/astro/astro.js'), 'build', '--config', 'work/L3-1/e2e-proposed/astro.mode.config.mjs', '--outDir', out],
      {
        env: { ...process.env, TK_ORDERING: mode, TK_TOKEN: 'sample-token', PUBLIC_SITE_URL: `http://localhost:${at}`, PUBLIC_ORDER_WEBHOOK_URL: api, PUBLIC_API_URL: api },
        stdio: ['ignore', 'ignore', 'inherit'],
      },
    );
    if (build.status !== 0) process.exit(1);
  }
  await serveBuiltSite({ dir: join(root, out), webhookUrl: api, port: at, host: '127.0.0.1' });
}
console.log('ready');
