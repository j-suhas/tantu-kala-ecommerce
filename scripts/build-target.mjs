// Which order script a build may talk to (THREATS R-43), the token it may use, and the build ID.
//
//   branch main on Cloudflare     the committed production addresses, or the build stops
//   any other branch there        PREVIEW_API_URL for both carts, or no address at all
//   anywhere else                 as set by whoever starts the build
//
// Cloudflare gives the same build variables to every branch, so production and preview have their own
// names. No message here holds an address: build output is read by more people than the settings are.
import { execFileSync } from 'node:child_process';
import { loadEnv } from 'vite';

/** A reason to stop the build. Its message is written for Suhas; there is no stack trace. */
export class BuildStop extends Error {}

/** The address of the new cart (LLD-05) and of the old one (v1). */
const NAMES = ['PUBLIC_API_URL', 'PUBLIC_ORDER_WEBHOOK_URL'];
const text = (value) => (typeof value === 'string' ? value.trim() : '');

export const onCloudflare = (env) => Boolean(text(env.WORKERS_CI) || text(env.WORKERS_CI_BRANCH));

/** Host and path as a browser reads them: "..", ports, capitals of the host and percent codes worked out. */
function hostAndPath(url) {
  let at = /^[a-z][a-z\d+.-]*:\/\//i.test(url) ? url : `https://${url}`;
  // Codes can hide other codes or a "..", so again until nothing changes.
  for (let i = 0; i < 5; i++) {
    const { hostname, pathname } = new URL(at);
    let path = pathname;
    try {
      path = decodeURIComponent(pathname);
    } catch {
      path = pathname.replace(/%[2-7][0-9a-f]/gi, (code) => String.fromCharCode(parseInt(code.slice(1), 16)));
    }
    const next = `https://${hostname}${path}`;
    if (next === at) break;
    at = next;
  }
  return at.slice('https://'.length);
}

/** What tells one script from another: the ID after /s/, or else host and path. '' for no address. */
export function scriptOf(url) {
  let at = text(url);
  if (!at) return '';
  try {
    at = hostAndPath(at);
  } catch {
    // Not an address: compared as it is written.
  }
  const id = /\/s\/([^/?#]+)/i.exec(at)?.[1];
  return (id ?? at.replace(/[?#].*$/, '').replace(/\/+$/, '')).toLowerCase();
}

/** Stops on a variable that is filled in badly, before it can be taken for something else later on. */
function checkShapes(env) {
  const url = text(env.PREVIEW_API_URL);
  // Real IDs have about 70 signs, so 20 lets no example such as "..." or "YOUR_SCRIPT_ID" through.
  if (url && !(/^https:\/\/[^\s/]+\/\S+$/i.test(url) && /^[\w-]{20,}$/.test(scriptOf(url)))) {
    throw new BuildStop('PREVIEW_API_URL is not the address of an order script. It must be the whole web app address: https, a long ID after /s/, and /exec at the end. Copy it again from Deploy > Manage deployments of the test script, or remove the variable.');
  }
  for (const name of ['BUILD_TOKEN', 'PREVIEW_BUILD_TOKEN']) {
    if (env[name] && !/^[A-Za-z0-9_-]{22,64}$/.test(env[name])) {
      throw new BuildStop(`${name} must be 22 to 64 letters, digits, hyphens or underscores, without spaces. Copy it again.`);
    }
  }
}

/** What the live site needs, letter for letter: the web app at Google. Its policy blocks any other host, and /dev works only for the owner. */
const WEB_APP = /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]{20,}\/exec$/;

/** Do two addresses lead to the same script? /exec or /dev, a query, a port or how it is coded do not matter. */
export const sameScript = (a, b) => scriptOf(a) !== '' && scriptOf(a) === scriptOf(b);

/**
 * `files` holds the values of the settings files alone (settingsOnDisk).
 * @returns {{ place: 'main' | 'preview' | 'local', api: string, webhook: string, token: string, note?: string }}
 */
export function orderAddresses(env, files) {
  checkShapes(env);
  if (!onCloudflare(env)) {
    const [api, webhook] = NAMES.map((name) => text(env[name] ?? files[name]));
    return { place: 'local', api, webhook, token: env.BUILD_TOKEN ?? '' };
  }

  // The exact name: "Main" is another branch.
  if (env.WORKERS_CI_BRANCH === 'main') {
    for (const name of NAMES) {
      if (!text(files[name])) {
        throw new BuildStop(`${name} is missing in the committed production settings, so the live site could not take orders. Add it there.`);
      }
      if (!WEB_APP.test(text(files[name]))) {
        throw new BuildStop(`${name} in the committed production settings is not the address of an order script, so the live site could not take orders. It must be the whole web app address: https://script.google.com, a long ID after /s/, and /exec at the end. Copy it again from Deploy > Manage deployments.`);
      }
      if (text(env[name]) && !sameScript(env[name], files[name])) {
        throw new BuildStop(`The Cloudflare build variable ${name} is another address than the committed one. Remove that variable at Cloudflare.`);
      }
      if (sameScript(files[name], env.PREVIEW_API_URL)) {
        throw new BuildStop(`${name} in the committed production settings is the test script (PREVIEW_API_URL). The live site must use the live script.`);
      }
    }
    if (sameScript(files.PUBLIC_API_URL, files.PUBLIC_ORDER_WEBHOOK_URL)) {
      throw new BuildStop('PUBLIC_API_URL and PUBLIC_ORDER_WEBHOOK_URL in the committed production settings are the same script. PUBLIC_API_URL must be the address of the new one.');
    }
    return { place: 'main', api: text(files.PUBLIC_API_URL), webhook: text(files.PUBLIC_ORDER_WEBHOOK_URL), token: env.BUILD_TOKEN ?? '' };
  }

  const url = text(env.PREVIEW_API_URL);
  const without = (why) => ({
    place: 'preview',
    api: '',
    webhook: '',
    token: '',
    note: `This preview has no order script, so it cannot save orders: ${why}`,
  });
  if (!url) return without('PREVIEW_API_URL is not set at Cloudflare.');
  const live = NAMES.map((name) => files[name]).filter((value) => text(value));
  if (!live.length) return without('the production settings hold no address to compare PREVIEW_API_URL with.');
  if (live.some((value) => sameScript(value, url))) {
    return without('PREVIEW_API_URL is the live order script. Set it to the address of the test script.');
  }
  return { place: 'preview', api: url, webhook: url, token: env.PREVIEW_BUILD_TOKEN ?? '' };
}

/** The PUBLIC_ values of the settings files as `astro build` reads them, without the environment's own. */
export function settingsOnDisk(root) {
  const kept = Object.entries(process.env).filter(([name]) => name.startsWith('PUBLIC_'));
  for (const [name] of kept) delete process.env[name];
  try {
    return loadEnv('production', root, 'PUBLIC_');
  } finally {
    Object.assign(process.env, Object.fromEntries(kept));
  }
}

/** The commit being built, or '' outside a git folder. */
export function commitOf(env, root) {
  const given = text(env.WORKERS_CI_COMMIT_SHA);
  if (given) return given;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

/** PUBLIC_BUILD_ID, else the start of the commit. It fits the `buildId` rule of the contract. */
export function buildIdOf(env, commit) {
  const given = env.PUBLIC_BUILD_ID;
  if (!given) return /^[0-9a-f]{12,}$/i.test(commit) ? commit.slice(0, 12).toLowerCase() : 'dev';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(given)) {
    throw new BuildStop('PUBLIC_BUILD_ID must be 1 to 40 letters, digits, dots, hyphens or underscores, and start with a letter or digit.');
  }
  return given;
}
