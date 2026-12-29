/**
 * Web copies of a home page scene (HOME-HERO, D-143).
 *
 *   npm run scene -- "path/to/picture.png" yarn-trio
 *   npm run scene -- "path/to/picture.png" yarn-trio-phone 0.485 0.994 0.16 0.84
 *
 * Writes public/images/home/<name>-<width>.webp and .jpg in several widths, never wider than the
 * picture itself or 2560 pixels. The four numbers cut out a part first: left, right, top and bottom edge, each
 * between 0 and 1. Older copies with the same name are replaced. Colours are not touched and the picture is never enlarged.
 */
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve('public/images/home'); // npm runs this in the project folder
const WIDTHS = [480, 768, 1200, 1920];
const WIDEST = 2560;

function stop(message) {
  console.error(message);
  process.exit(1);
}

const [source, name, ...edges] = process.argv.slice(2);
if (!source || !name) stop('Write the picture and a name: npm run scene -- "path/to/picture.png" my-scene');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) stop(`The name "${name}" may only have small letters, digits and single hyphens, such as yarn-trio.`);

const cut = edges.map(Number);
if (cut.length && (cut.length !== 4 || !cut.every((n) => n >= 0 && n <= 1) || cut[0] >= cut[1] || cut[2] >= cut[3])) {
  stop('To cut out a part, write four numbers between 0 and 1: left, right, top, bottom. For example 0.485 0.994 0.16 0.84');
}

let picture;
try {
  // Turn a phone photo upright first, so that the edges mean what the eye sees. PNG loses nothing in between.
  picture = await sharp(source).rotate().png().toBuffer({ resolveWithObject: true });
} catch (error) {
  stop(`Cannot open "${source}". Check the path, and save the picture as JPG, PNG or WebP. Details: ${error.message}`);
}
const { width: w, height: h } = picture.info;
const [left, right, top, bottom] = cut.length ? cut : [0, 1, 0, 1];
const area = { left: Math.round(left * w), top: Math.round(top * h) };
area.width = Math.round(right * w) - area.left;
area.height = Math.round(bottom * h) - area.top;
if (area.width < 1 || area.height < 1) stop('The part to cut out is empty. Move the edges further apart.');

await mkdir(OUT, { recursive: true });
// Old copies of the same name go first: the page offers every width it finds.
for (const file of await readdir(OUT)) {
  if (new RegExp(`^${name}-\\d+\\.(webp|jpg)$`).test(file)) await rm(path.join(OUT, file));
}
const largest = Math.min(area.width, WIDEST);
for (const width of [...WIDTHS.filter((n) => n < largest), largest]) {
  const copy = sharp(picture.data).extract(area).resize({ width, withoutEnlargement: true });
  const file = path.join(OUT, `${name}-${width}`);
  const webp = await copy.clone().webp({ quality: 80 }).toFile(`${file}.webp`);
  const jpg = await copy.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(`${file}.jpg`);
  console.log(`${name}-${width}: ${webp.width} x ${webp.height}, webp ${Math.round(webp.size / 1024)} KB, jpg ${Math.round(jpg.size / 1024)} KB`);
}
