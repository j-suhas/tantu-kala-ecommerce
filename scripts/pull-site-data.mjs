// First step of `npm run build` (LLD-07 §3): the shop's settings and approved reviews from the Google Sheet.
//
//   no build token (a laptop, CI)      nothing is asked, no file; the committed settings count;
//                                      on main only while the live site has nothing from the Sheet, else it stops
//   a good reply                       src/data/generated/site-data.json, source "sheet"
//   no usable reply, 3 times           committed settings, no reviews, source "fallback", a warning;
//                                      on main only while the live site has nothing from the Sheet, else it stops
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

// Together under 60 seconds, also when every try runs out of time. On main one look at the live site can follow.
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

/** What /build.json calls a build that has nothing from the Sheet. */
const NOT_FROM_SHEET = ['fallback', 'defaults', 'sample'];

/**
 * For main, when the Sheet did not answer (THREATS R-49). The committed prices may go online only while the live site
 * has none from the Sheet: it has no /build.json yet, or that names another source. Anything else stops the build,
 * also no answer, so the live site keeps the prices that were published.
 */
async function checkNeverFromSheet({ site, tryMs, retry }) {
  const stop = (why) => {
    throw new BuildStop(
      `The Google Sheet was not read: ${retry}. ${why}\n` +
        'With the committed settings it could go back to old prices and lose its reviews, so this build is not used.\n' +
        'In a few minutes start this build again at Cloudflare, or choose Publish in the Sheet. If it stops again, open the Sheet, choose Check, and look at the runs of the order script (Executions).',
    );
  };
  if (!/^https?:\/\/[^\s/]+/i.test(site ?? '')) stop('PUBLIC_SITE_URL is missing or wrong in the committed production settings, so it cannot be seen what the live site has.');
  let source;
  try {
    // A new address each time, so that no copy on the way answers. The time covers reading too.
    const reply = await fetch(new URL(`/build.json?t=${Date.now()}`, site), { cache: 'no-store', signal: AbortSignal.timeout(tryMs) });
    if (reply.status === 404) return;
    if (reply.status === 200) source = JSON.parse(await reply.text())?.source;
  } catch {
    // No answer, or no JSON.
  }
  if (source === 'sheet') stop('The live site has settings that were published from the Sheet.');
  if (!NOT_FROM_SHEET.includes(source)) stop('It could not be seen which settings the live site has.');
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
    if (place === 'main') await checkNeverFromSheet({ site: files.PUBLIC_SITE_URL, tryMs, retry: 'BUILD_TOKEN is not set at Cloudflare' });
    if (place === 'main') log('WARNING: BUILD_TOKEN is not set at Cloudflare, so the order script was not asked. Nobody looked whether PUBLIC_API_URL is the new script.');
    log(`Site data: defaults (no build token${place === 'preview' ? ' for the test script' : ''}). The committed settings count, without reviews.`);
    return 'defaults';
  }
  if (!api) throw new BuildStop('BUILD_TOKEN is set, but PUBLIC_API_URL is not, so there is no order script to ask.');
  if (!/^https:\/\//i.test(api) && !IS_LOCAL.test(api)) throw new BuildStop('PUBLIC_API_URL must start with https://, or the build token could be read on its way.');

  const { data, retry } = await ask({ url: api, token, buildId: buildIdOf(env, commitOf(env, root)), tryMs, waitsMs });
  if (data) return save(data, 'sheet');
  if (place === 'main') await checkNeverFromSheet({ site: files.PUBLIC_SITE_URL, tryMs, retry });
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
