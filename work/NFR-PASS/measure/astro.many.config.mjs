// No piece of the shop has more than one photo today. This build gives the first piece four more (the photos of
// other pieces), in what Vite reads and never in the file, so that the gallery with many photos can be measured.
// Writes to uat/ only.
import site from '../../../astro.config.mjs';

if (!process.argv.some((a) => /^uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');

const swap = {
  name: 'tk-test-many-photos',
  enforce: 'pre',
  transform(code, id) {
    if (!id.split('?')[0].replace(/\\/g, '/').endsWith('/src/data/products.json')) return;
    const list = JSON.parse(code);
    list[0].images = list.slice(1, 5).map((p) => p.image);
    return JSON.stringify(list);
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
