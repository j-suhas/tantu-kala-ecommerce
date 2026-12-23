// What a built site must pass before uat.mjs serves it: its order address is the local fake sheet and
// nothing in it points at a real order script. Test-only.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createStaticServer } from './static-server.mjs';

const REAL_SCRIPT = /script\.google(usercontent)?\.com\/(macros|a\/)/;

/** Why the build in `dir` must not be served, or null. */
export function buildProblem(dir, webhookUrl) {
  const files = readdirSync(dir, { recursive: true })
    .filter((f) => /\.(html|m?js|json)$/.test(f))
    .map((f) => readFileSync(join(dir, f), 'utf8'));
  if (files.some((t) => REAL_SCRIPT.test(t))) return 'the build points at the real order script';
  if (!files.some((t) => t.includes(webhookUrl))) return 'the build does not point at the local fake sheet';
  return null;
}

/** The only way uat.mjs serves built files: checked first, then listening. */
export async function serveBuiltSite({ dir, webhookUrl, port, host }) {
  const problem = buildProblem(dir, webhookUrl);
  if (problem) throw new Error(`Not serving: ${problem}.`);
  const server = createStaticServer(dir);
  await new Promise((ok, fail) => server.once('error', fail).listen(port, host, ok));
  return server;
}
