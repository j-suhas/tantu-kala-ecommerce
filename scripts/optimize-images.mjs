/**
 * Image pipeline (run: `npm run optimize`).
 *
 * WORKFLOW: keep your original photo in `image-masters/<name>.<ext>` (named like the file listed
 * in `image` or `images`) — any common
 * image format sharp can read (JPG, PNG, WebP, AVIF, TIFF, GIF; not HEIC) — outside
 * `public/`, kept local & git-ignored. Then run this. For every product in
 * products.json it regenerates, from the master of each listed photo, into public/images/products/:
 *   - <name>.jpg  — compressed JPG fallback (~100–250 KB), even if the master is a PNG
 *   - <name>.webp — what modern browsers actually load (via <picture>)
 * and, from `image` only, public/og/<slug>.jpg (1200×630) for WhatsApp/Facebook link previews.
 *
 * A normal run deletes nothing: it lists the pictures in public/images/products and public/og that
 * no product uses. `npm run optimize -- --prune` deletes them, and only while the content check
 * finds no mistake in the product file (missing photo files aside). A picture whose name matches
 * any text in the product file, ignoring capitals and outer spaces, is never deleted.
 * Idempotent: derived from masters.
 */
import sharp from 'sharp';
import { readFile, readdir, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { taxonomy } from '../src/config/taxonomy.mjs';
import { findJsonProblem } from '../src/lib/content-json.ts';
import { validateProducts } from '../src/lib/content.ts';
import { isUnused, listedFiles, namesIn, planImages } from './image-plan.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'public', 'images', 'products'); // generated output (committed)
const ORIG = path.join(ROOT, 'image-masters'); // your originals (local, git-ignored)
const OG = path.join(ROOT, 'public', 'og');

const MAX_DISPLAY = 1400;
const MAX_WEBP = 1200;

/** Lists the pictures no product uses; deletes them only with `--prune` and a clean product file. */
async function unusedPictures(products, text) {
  const names = namesIn(products);
  const filesIn = async (dir) => (await readdir(dir, { withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name);
  const photos = await filesIn(SRC);
  const unused = [
    ...photos.filter((f) => isUnused(f, names)).map((f) => path.join(SRC, f)),
    ...(await filesIn(OG)).filter((f) => f !== 'default.jpg' && isUnused(f, names)).map((f) => path.join(OG, f)),
  ];
  const shown = (file) => path.relative(ROOT, file).split(path.sep).join('/');

  const missing = [...new Set(listedFiles(products).filter((f) => !photos.includes(f)))];
  if (missing.length) {
    console.log(`Some listed photos are not in the folder (${missing.join(', ')}). Check those names before you delete anything.`);
  }
  if (!unused.length) return;
  console.log(`Pictures that no product uses (${unused.length}):\n${unused.map((f) => `  ${shown(f)}`).join('\n')}`);
  if (!process.argv.includes('--prune')) {
    console.log('Nothing was deleted. To delete these files, run: npm run optimize -- --prune');
    return;
  }

  // Missing photo files are left out of this: every picture "exists".
  const repeated = findJsonProblem(text);
  const mistakes = [...(repeated ? [repeated] : []), ...validateProducts(products, taxonomy, () => true).map((e) => e.message)];
  if (mistakes.length) {
    console.error(
      `Nothing was deleted. Fix these mistakes in products.json first, then run this again:\n${mistakes.map((m) => `  ${m}`).join('\n')}`,
    );
    process.exitCode = 1;
    return;
  }
  for (const file of unused) {
    await rm(file);
    console.log(`deleted: ${shown(file)}`);
  }
}

async function main() {
  await mkdir(ORIG, { recursive: true });
  await mkdir(OG, { recursive: true });
  await mkdir(SRC, { recursive: true });

  // Index masters by base name (any extension), so we accept whatever format you saved
  // the original as — no hard-coded extension list to keep in sync.
  const masterByBase = new Map();
  for (const f of existsSync(ORIG) ? await readdir(ORIG) : []) {
    if (!f.includes('.')) continue;
    masterByBase.set(f.replace(/\.[^.]+$/, '').toLowerCase(), path.join(ORIG, f));
  }
  const findMaster = (base) => masterByBase.get(base.toLowerCase()) ?? null;

  const text = await readFile(path.join(ROOT, 'src', 'data', 'products.json'), 'utf8');
  let products;
  try {
    products = JSON.parse(text);
  } catch (err) {
    console.error(findJsonProblem(text) ?? err.message);
    process.exitCode = 1;
    return;
  }

  for (const { slug, base, share } of planImages(products)) {
    const master = findMaster(base);
    if (!master) {
      console.warn(`! no master in image-masters/ for "${base}" (product ${slug}) — skipped`);
      continue;
    }

    try {
      const img = sharp(master).rotate(); // decode + auto-orient once, then clone per output
      await img.clone()
        .resize({ width: MAX_DISPLAY, height: MAX_DISPLAY, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(SRC, `${base}.jpg`));
      await img.clone()
        .resize({ width: MAX_WEBP, withoutEnlargement: true })
        .webp({ quality: 78 }).toFile(path.join(SRC, `${base}.webp`));
      if (share) {
        await img.clone()
          .resize(1200, 630, { fit: 'cover' })
          .jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(OG, `${slug}.jpg`));
      }
      console.log(`optimized: ${base} (jpg + webp${share ? ' + og' : ''})`);
    } catch (err) {
      console.warn(`! failed to process master for "${slug}" (${path.basename(master)}): ${err.message}`);
    }
  }

  await unusedPictures(products, text);

  // Default OG (brand card): the Tantu Kala logo emblem centred on its own brown
  // ground, laid out 1200×630 for WhatsApp/Facebook/Twitter link previews. Sourced
  // from public/brand/logo.jpeg (a stable path outside the pruned products dir) so
  // catalog changes never touch it. Falls back to a plain brand-brown card if the
  // logo is missing, so the build never breaks.
  const BRAND_BROWN = { r: 77, g: 49, b: 38 }; // #4D3126 — the logo's background
  const logoPath = path.join(ROOT, 'public', 'brand', 'logo.jpeg');
  const ogCard = sharp({ create: { width: 1200, height: 630, channels: 3, background: BRAND_BROWN } });
  if (existsSync(logoPath)) {
    const side = 590;
    const emblem = await sharp(logoPath).resize(side, side, { fit: 'cover' }).toBuffer();
    await ogCard
      .composite([{ input: emblem, top: Math.round((630 - side) / 2), left: Math.round((1200 - side) / 2) }])
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(path.join(OG, 'default.jpg'));
  } else {
    await ogCard.jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(OG, 'default.jpg'));
    console.warn('! public/brand/logo.jpeg missing — default OG is a plain brand card');
  }
  console.log('og: default.jpg (brand logo card)');
}

main().catch((e) => { console.error(e); process.exit(1); });
