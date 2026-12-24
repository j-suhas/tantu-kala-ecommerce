// Builds the site for 'site', 'whatsapp' and the unknown word 'Site', and serves them with one local fake.
// Existing builds in uat/ are used again; delete uat/b-* for new ones.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createFake } from '../../../../scripts/uat/fake-apps-script.mjs';
import { serveBuiltSite } from '../../../../scripts/uat/built-site.mjs';

const root = process.cwd();
const slot = 27;
const port = 4321 + slot * 10;
const fakePort = 8787 + slot * 10;
const api = `http://localhost:${fakePort}/exec`;
const fake = createFake({ root, siteUrl: `http://localhost:${port}`, slot, offline: true });
await fake.listen(fakePort, '127.0.0.1');
for (const [word, at] of [['site', port], ['whatsapp', port + 1], ['Site', port + 2]]) {
  const out = `uat/b-${at}`;
  if (!existsSync(join(root, out, 'cart/index.html'))) {
    const build = spawnSync(process.execPath, [join(root, 'node_modules/astro/astro.js'), 'build', '--config', 'work/L3-1/tests/b/astro.word.config.mjs', '--outDir', out], {
      env: { ...process.env, TK_WORD: word, PUBLIC_SITE_URL: `http://localhost:${at}`, PUBLIC_ORDER_WEBHOOK_URL: api, PUBLIC_API_URL: api },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    if (build.status !== 0) process.exit(1);
  }
  await serveBuiltSite({ dir: join(root, out), webhookUrl: api, port: at, host: '127.0.0.1' });
}
console.log('ready');
