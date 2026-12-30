// The normal site with the payment link page and the order status page open, for a test build only. It changes what Vite
// reads, never the files, and refuses to write anywhere but uat/.
import site from '../../../astro.config.mjs';

if (!process.argv.some((a) => /^uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');
const swap = {
  name: 'tk-test-switch',
  enforce: 'pre',
  transform(code, id) {
    if (/[\\/](paylink|status)[\\/]open\.ts$/.test(id.split('?')[0])) return code.replace(/(PAYLINK_OPEN|STATUS_OPEN) = false/, '$1 = true');
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
