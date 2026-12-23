// Which pictures `npm run optimize` makes and which it may delete. No file access, so it is tested
// without the real folders. Listed photos are `image` and every file in `images` (may be missing or null).

const baseOf = (file) => file.replace(/\.[^.]+$/, '');
const isFile = (f) => typeof f === 'string' && f !== '';

export function planImages(products) {
  const jobs = []; // { slug, base, share }: make base.jpg and base.webp; `share` also og/<slug>.jpg
  const keepBase = new Set();
  const keepFile = new Set();
  const keepOg = new Set();

  for (const p of products) {
    if (!p) continue;
    // A slip such as text instead of a list must never cost a photo.
    const gallery = [p.images].flat().filter(isFile);
    const listed = [p.image, ...gallery].filter(isFile);
    for (const f of listed) {
      keepFile.add(f);
      keepBase.add(baseOf(f));
    }
    if (!p.slug) continue;
    const main = isFile(p.image) ? baseOf(p.image) : '';
    if (main) keepOg.add(`${p.slug}.jpg`);
    for (const base of new Set(listed.map(baseOf))) jobs.push({ slug: p.slug, base, share: base === main });
  }
  return { jobs, keepBase, keepFile, keepOg };
}

/** A file in public/images/products that may be deleted. A listed file never is. */
export function isStaleImage(file, { keepBase, keepFile }) {
  if (keepFile.has(file)) return false;
  const ext = file.split('.').pop().toLowerCase();
  // PNGs are never served (we serve JPG), so an unlisted one goes.
  return ext === 'png' || (['jpg', 'jpeg', 'webp'].includes(ext) && !keepBase.has(baseOf(file)));
}
