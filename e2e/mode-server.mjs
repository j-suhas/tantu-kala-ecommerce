// The site as it is with another word at the switch `ordering`, for the tests of that switch: 'whatsapp' one port
// after the site of this slot (4321 + 10 x slot), and a word nobody knows ('Site') two ports after it. Nothing on
// these pages may send an order (the second one is also built as a preview, for the line about a test shop), so there is no order script here: the address is that of the slot's own fake.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { serveBuiltSite } from '../scripts/uat/built-site.mjs';
import { slotFrom } from '../scripts/uat/slot.mjs';

const root = process.cwd();
const slot = slotFrom(process.env.TK_UAT_SLOT);
const port = 4321 + slot * 10;
const api = `http://localhost:${8787 + slot * 10}/exec`;

// The port of 'whatsapp' is the one Playwright waits for, so it comes last.
for (const [word, at] of [['Site', port + 2], ['whatsapp', port + 1]]) {
  const out = `uat/switch-${slot}-${word === 'Site' ? 'unknown' : word}`;
  const build = spawnSync(process.execPath, [join(root, 'node_modules/astro/astro.js'), 'build', '--config', 'e2e/astro.mode.config.mjs', '--outDir', out], {
    env: { ...process.env, TK_ORDERING: word, TK_TOKEN: 'sample-token', PUBLIC_PREVIEW: word === 'Site' ? '1' : '', PUBLIC_SITE_URL: `http://localhost:${at}`, PUBLIC_ORDER_WEBHOOK_URL: api, PUBLIC_API_URL: api },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (build.status !== 0) process.exit(1);
  await serveBuiltSite({ dir: join(root, out), webhookUrl: api, port: at, host: '127.0.0.1' });
}
