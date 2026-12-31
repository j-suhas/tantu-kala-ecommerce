// Writes public/_redirects (gen-redirects.mjs), then runs `astro build` with the order addresses and the build ID this build may use (build-target.mjs). Astro reads
// the environment before the settings files, also an empty value, so what is set here wins.
// Usage: node scripts/build-site.mjs [arguments for astro build]
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildIdOf, commitOf, orderAddresses, settingsOnDisk } from './build-target.mjs';
import { runStep } from './pull-site-data.mjs';

/** The environment for `astro build`. The tokens stay out of it: the pages never need them. */
export function siteEnv(env, files, commit) {
  const { place, api, webhook } = orderAddresses(env, files);
  const { BUILD_TOKEN, PREVIEW_BUILD_TOKEN, ...rest } = env;
  // The checks at GitHub have no order script, and what they build never goes online. The cart does not build without
  // an address while ordering is on the site, so there it gets one on the test computer itself.
  const inChecks = place === 'local' && env.GITHUB_ACTIONS === 'true' && !api;
  return {
    ...rest,
    // Not on Cloudflare: the settings files and the caller decide, as before.
    ...(place === 'local' ? {} : { PUBLIC_API_URL: api, PUBLIC_ORDER_WEBHOOK_URL: webhook }),
    // Always set, because an empty value here also beats the settings files. A preview says on every page that it is
    // not the shop. Without a script nobody can order on it, so its cart leads to WhatsApp. Neither word ever on main.
    PUBLIC_PREVIEW: place === 'preview' ? '1' : '',
    PUBLIC_PREVIEW_WITHOUT_ORDERS: place === 'preview' && !api ? '1' : '',
    ...(inChecks ? { PUBLIC_API_URL: 'http://localhost:8787/exec' } : {}),
    PUBLIC_BUILD_ID: buildIdOf(env, commit),
    // For /build.json. Empty when it is not known.
    PUBLIC_GIT_SHA: /^[0-9a-f]{40}$/i.test(commit) ? commit : '',
  };
}

function main() {
  const root = process.cwd();
  const env = siteEnv(process.env, settingsOnDisk(root), commitOf(process.env, root));
  // Into public/, so Astro copies it to dist/_redirects. An invalid rule stops the build.
  const rules = spawnSync(process.execPath, [join(root, 'scripts', 'gen-redirects.mjs')], { cwd: root, stdio: 'inherit' });
  if (rules.status !== 0) {
    process.exitCode = 1;
    return;
  }
  const astro = join(root, 'node_modules', 'astro', 'astro.js');
  const run = spawnSync(process.execPath, [astro, 'build', ...process.argv.slice(2)], { cwd: root, env, stdio: 'inherit' });
  if (run.status !== 0) process.exitCode = 1;
}

const startedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (startedDirectly) await runStep(main);
