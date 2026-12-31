// The site with two words changed while it is built for a test: STATUS_OPEN and SITE.ordering = 'site', as a launch
// would have it. It changes what Vite reads, never a file, and writes to uat/ only.
import open from '../e2e-proposed/astro.open.config.mjs';

const newCart = {
  name: 'tk-test-new-cart',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]config[\\/]site\.mjs$/.test(id.split('?')[0])) return;
    const out = code.replace(/^(\s*ordering: )'\w+',$/m, "$1'site',");
    if (!out.includes("ordering: 'site'")) throw new Error('The switch was not found in site.mjs.');
    return out;
  },
};
export default { ...open, vite: { ...open.vite, plugins: [...(open.vite?.plugins ?? []), newCart] } };
