// First step of `npm run build` (LLD-07 §3): the shop's settings and approved reviews from the Google Sheet.
//
//   no build token (a laptop, CI)      nothing is asked, no file; the committed settings count
//   a good reply                       src/data/generated/site-data.json, source "sheet"
//   no usable reply, 3 times           committed settings, no reviews, source "fallback", a warning
//   a refusal, or a wrong reply        the build stops; the live site stays as it is
//   SITE_DATA_FIXTURE=1                made-up data, source "sample"; never on Cloudflare
//
// Usage: node scripts/pull-site-data.mjs [--no-sheet] [--root <folder>]
//   --no-sheet   ask nobody, also with a token (`npm run dev`, `npm run uat`)
// The token comes from the environment only, travels in the body, and is never printed.
import { mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SETTINGS } from '../src/config/settings.mjs';
import { envelope, post } from '../src/lib/api-send.ts';
import { BuildStop, buildIdOf, commitOf, onCloudflare, orderAddresses, settingsOnDisk } from './build-target.mjs';
import { checkExport, readReply } from './site-export.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const GENERATED = 'src/data/generated/site-data.json';
const SAMPLE = join(REPO, 'src/data/fixtures/site-data.sample.json');

// Together under 60 seconds, also when every try runs out of time.
export const TRIES = 3;
export const TRY_MS = 17_000;
export const WAITS_MS = [1_000, 3_000];

const IS_LOCAL = /^http:\/\/(?:127\.0\.0\.1|localhost)[:/]/;

/** Is the token in this answer, also when some of its signs are written as codes? */
function holds(text, token) {
  try {
    return text.includes(token) || JSON.stringify(JSON.parse(text)).includes(token);
  } catch {
    return false; // not JSON: never used
  }
}

/** Asks the order script. Gives { data }, or { retry } with the last reason after every try failed. */
async function ask({ url, token, buildId, tryMs, waitsMs }) {
  const body = envelope('site.export', { buildToken: token }, { buildId });
  let result;
  for (let i = 0; i < TRIES; i++) {
    if (i > 0) await new Promise((ok) => setTimeout(ok, waitsMs[i - 1]));
    const answer = await post(url, body, tryMs);
    if (answer === 'TIMEOUT') result = { retry: 'the order script took too long' };
    else if (answer === 'OFFLINE') result = { retry: 'the order script could not be reached' };
    else {
      // Before anything of it is read: a value of the reply can end up in the build output or on the site.
      if (holds(answer.text, token)) {
        throw new BuildStop('The answer of the order script holds the build token itself, so nothing of it is used. Look for it in the Settings and Reviews tabs and take it out. Then make a new token, in the Script Properties and at Cloudflare.');
      }
      result = readReply(answer.text);
    }
    if (result.data) return result;
  }
  return result;
}

/** Leaves the data of this build in GENERATED, or no file, and gives its source. */
export async function pullSiteData({ root, env, files, tryMs = TRY_MS, waitsMs = WAITS_MS, log = console.log }) {
  const file = join(root, GENERATED);
  // Before anything can go wrong: data of an earlier build must never end up in this one.
  rmSync(file, { force: true });
  const save = (data, source) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.new`, JSON.stringify({ ...data, source }, null, 2));
    renameSync(`${file}.new`, file);
    log(`Site data: ${source}. Settings version ${data.settingsVersion}, ${data.reviews.length} review(s).`);
    return source;
  };

  if (onCloudflare(env) && env.SITE_DATA_FIXTURE) {
    throw new BuildStop('SITE_DATA_FIXTURE is set at Cloudflare, so made-up reviews and prices would go online. Remove that variable.');
  }
  if (env.SITE_DATA_FIXTURE === '1') {
    log('WARNING: this site is built with SAMPLE DATA. Do not put it online.');
    return save(checkExport(JSON.parse(readFileSync(SAMPLE, 'utf8'))), 'sample');
  }

  const { place, api, token, note } = orderAddresses(env, files);
  if (note) log(`WARNING: ${note}`);
  if (!token) {
    log(`Site data: defaults (no build token${place === 'preview' ? ' for the test script' : ''}). The committed settings count, without reviews.`);
    return 'defaults';
  }
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(token)) {
    throw new BuildStop('The build token (BUILD_TOKEN, or PREVIEW_BUILD_TOKEN for a preview) must be 22 to 64 letters, digits, hyphens or underscores, without spaces. Copy it again.');
  }
  if (!api) throw new BuildStop('BUILD_TOKEN is set, but PUBLIC_API_URL is not, so there is no order script to ask.');
  if (!/^https:\/\//i.test(api) && !IS_LOCAL.test(api)) throw new BuildStop('PUBLIC_API_URL must start with https://, or the build token could be read on its way.');

  const { data, retry } = await ask({ url: api, token, buildId: buildIdOf(env, commitOf(env, root)), tryMs, waitsMs });
  if (data) return save(data, 'sheet');
  log(
    `\nWARNING: the Google Sheet was not read: ${retry}.\n` +
      'This site is built with the committed settings (src/config/settings.mjs) and WITHOUT reviews.\n' +
      'Changes made in the Settings tab are not in it. Publish again when the Sheet works.\n',
  );
  return save({ settings: SETTINGS, reviews: [], settingsVersion: 'committed' }, 'fallback');
}

/** Runs one step of the build; a reason to stop is printed without a stack trace. */
export async function runStep(step) {
  try {
    await step();
  } catch (error) {
    // Other errors may quote what was sent, so only their kind is printed.
    const why = error instanceof BuildStop ? error.message : `Something unexpected went wrong (${error?.name ?? 'error'}${error?.code ? `, ${error.code}` : ''}).`;
    console.error(`\nBUILD STOPPED. The live site stays as it is.\n${why}\n`);
    process.exitCode = 1;
  }
}

const startedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (startedDirectly) {
  const args = process.argv.slice(2);
  const root = args.includes('--root') ? resolve(args[args.indexOf('--root') + 1]) : REPO;
  const env = { ...process.env };
  if (args.includes('--no-sheet')) env.BUILD_TOKEN = env.PREVIEW_BUILD_TOKEN = '';
  await runStep(() => pullSiteData({ root, env, files: settingsOnDisk(root) }));
}
