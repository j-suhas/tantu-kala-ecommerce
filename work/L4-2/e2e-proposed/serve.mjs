// Builds the site with both forms open and the new bag, then hands over to the server of L4-1.
// Never on the slot of an L4-1 run that is still going: both use uat/l4-1-<slot>. TK_REUSE=1 serves the last build.
import { spawnSync } from 'node:child_process';
import { slotFrom } from '../../../scripts/uat/slot.mjs';

const slot = slotFrom(process.env.TK_UAT_SLOT ?? 29);
if (!process.env.TK_REUSE) {
  const out = `uat/l4-1-${slot}`;
  const api = `http://localhost:${8787 + slot * 10}/exec`;
  const { status } = spawnSync(process.execPath, ['node_modules/astro/astro.js', 'build', '--config', 'work/L4-2/e2e-proposed/astro.open.config.mjs', '--outDir', out], {
    env: { ...process.env, PUBLIC_SITE_URL: `http://localhost:${4321 + slot * 10}`, PUBLIC_ORDER_WEBHOOK_URL: api, PUBLIC_API_URL: api },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (status !== 0) process.exit(1);
  spawnSync(process.execPath, ['scripts/csp-hashes.mjs', out], { stdio: 'inherit' });
  process.env.TK_REUSE = '1';
}
await import('../../L4-1/e2e-proposed/serve.mjs');
