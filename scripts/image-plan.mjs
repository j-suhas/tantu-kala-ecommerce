// Which pictures `npm run optimize` makes and which count as unused. No file access, so it is tested
// without the real folders. Listed photos are `image` and every file in `images` (may be missing or null).

const PICTURE = /\.(jpe?g|png|webp)$/i;
const isFile = (f) => typeof f === 'string' && f !== '';
const listOf = (products) => (Array.isArray(products) ? products.filter(Boolean) : []);
const filesOf = (p) => [p.image, ...[p.images].flat()].filter(isFile);

/** Every photo file the products list. */
export const listedFiles = (products) => listOf(products).flatMap(filesOf);

/** `{ slug, base, share }`: make base.jpg and base.webp; `share` also og/<slug>.jpg. */
export function planImages(products) {
  const jobs = [];
  for (const p of listOf(products)) {
    if (!p.slug) continue;
    const bases = filesOf(p).map((f) => f.replace(/\.[^.]+$/, ''));
    const main = isFile(p.image) ? p.image.replace(/\.[^.]+$/, '') : '';
    for (const base of new Set(bases)) jobs.push({ slug: p.slug, base, share: base === main });
  }
  return jobs;
}

/** How a file and a text in the product file are compared: no folder, type, capitals or outer spaces. */
const nameOf = (text) => text.trim().split(/[\\/]/).pop().replace(PICTURE, '').trim().toLowerCase();

/**
 * The names of every text anywhere in the product file, field names too. A slip (a list where one
 * name belongs, a misspelt field, a wrong capital) then never makes a photo look unused.
 */
export function namesIn(data, names = new Set()) {
  if (typeof data === 'string') {
    // Whole, and cut at commas, for several names typed into one text.
    for (const part of [data, ...data.split(/[,;]/)]) names.add(nameOf(part));
  } else if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      namesIn(key, names);
      namesIn(value, names);
    }
  }
  return names;
}

/** A picture that nothing in the product file names. Other kinds of file never count. */
export const isUnused = (file, names) => PICTURE.test(file) && !names.has(nameOf(file));
