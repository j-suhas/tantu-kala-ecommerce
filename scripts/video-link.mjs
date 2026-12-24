// Prints the link for one video (VIDEO-1).
//   node scripts/video-link.mjs <occasion or product> <video name> [--source instagram] [--campaign <name>]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadEnv } from 'vite';
import { taxonomy } from '../src/config/taxonomy.mjs';
import { VIDEO_SOURCES, videoLink } from '../src/lib/video-links.ts';

const USAGE = `Use: node scripts/video-link.mjs <occasion or product> <video name> [--source <where>] [--campaign <name>]
  <where> is one of: ${VIDEO_SOURCES.join(', ')} (instagram when left out)
  The video name has no spaces, for example reel-01.`;

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

try {
  let args;
  try {
    args = parseArgs({ options: { source: { type: 'string' }, campaign: { type: 'string' } }, allowPositionals: true });
  } catch {
    throw new Error(USAGE);
  }
  const [page, video, ...more] = args.positionals;
  if (video === undefined || more.length) throw new Error(USAGE);
  // The same address the build gives the site (astro.config.mjs).
  const siteUrl = loadEnv('production', root, 'PUBLIC_').PUBLIC_SITE_URL || 'https://tantukala.embox.in';
  const products = JSON.parse(readFileSync(resolve(root, 'src/data/products.json'), 'utf8'));
  console.log(videoLink({ page, video, ...args.values }, { siteUrl, products, taxonomy }));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
