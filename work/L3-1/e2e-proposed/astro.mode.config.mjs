// The normal site with one word changed while it is built for a test: the switch `ordering` in
// src/config/site.mjs. It changes what Vite reads, never the file, and refuses to write anywhere but uat/.
import site from '../../../astro.config.mjs';

const mode = process.env.TK_ORDERING;
if (!['old', 'site', 'whatsapp'].includes(mode)) throw new Error('Set TK_ORDERING to old, site or whatsapp.');
if (!process.argv.some((a) => /^uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');

const swap = {
  name: 'tk-test-switch',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]src[\\/]config[\\/]site\.mjs$/.test(id.split('?')[0])) return;
    const out = code
      .replace(/^(\s*ordering: )'\w+',$/m, `$1'${mode}',`)
      // A token, so that a test can see that /cart/ stays without analytics (R-24).
      .replace(/^(\s*cfAnalyticsToken: )"",$/m, `$1"${process.env.TK_TOKEN ?? ''}",`);
    if (!out.includes(`ordering: '${mode}'`)) throw new Error('The switch was not found in site.mjs.');
    return out;
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
