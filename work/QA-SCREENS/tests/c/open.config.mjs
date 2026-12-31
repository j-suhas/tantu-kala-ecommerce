// The normal site with three words changed while it is built for a test: the forms, the payment link page and the
// status page are open. It changes what Vite reads, never a file, and writes to a throwaway folder only.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { default: site } = await import(pathToFileURL(join(process.cwd(), 'astro.config.mjs')));
if (!process.argv.some((a) => /(^|[\\/])uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');
const swap = {
  name: 'tk-test-switch',
  enforce: 'pre',
  transform(code, id) {
    if (/[\\/](request|paylink|status)[\\/]open\.ts$/.test(id.split('?')[0])) return code.replace(/_OPEN = false/, '_OPEN = true');
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
