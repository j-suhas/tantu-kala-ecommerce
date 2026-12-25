// The normal site with one word changed while it is built for a test: PAYLINK_OPEN. TK_ORDERING=site switches the new
// checkout on too. It changes what Vite reads, never the files, and refuses to write anywhere but uat/.
import site from '../../../astro.config.mjs';

if (!process.argv.some((a) => /^uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');

const swap = {
  name: 'tk-test-switch',
  enforce: 'pre',
  transform(code, id) {
    const file = id.split('?')[0].replace(/\\/g, '/');
    if (file.endsWith('/src/components/paylink/open.ts')) return code.replace('PAYLINK_OPEN = false', 'PAYLINK_OPEN = true');
    if (!file.endsWith('/src/config/site.mjs')) return;
    // A token, so that a test can see that /pay/ stays without analytics (R-24).
    const out = code.replace(/^(\s*cfAnalyticsToken: )"",$/m, '$1"sample-token",');
    if (out === code) throw new Error('The analytics token was not found in site.mjs.');
    return process.env.TK_ORDERING === 'site' ? out.replace(/^(\s*ordering: )'\w+',$/m, "$1'site',") : out;
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
