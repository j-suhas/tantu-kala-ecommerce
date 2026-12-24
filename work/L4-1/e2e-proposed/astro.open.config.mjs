// The normal site with one word changed while it is built for a test: REQUESTS_OPEN. It changes what Vite reads, never
// the file, and refuses to write anywhere but uat/.
import site from '../../../astro.config.mjs';

if (!process.argv.some((a) => /^uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');

const swap = {
  name: 'tk-test-switch',
  enforce: 'pre',
  transform(code, id) {
    if (!/REQUESTS_OPEN = (true|false)/.test(code) || !/[\\/](request[\\/]open\.ts|requests\.mjs)$/.test(id.split('?')[0])) return;
    return code.replace(/REQUESTS_OPEN = false/, 'REQUESTS_OPEN = true');
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
