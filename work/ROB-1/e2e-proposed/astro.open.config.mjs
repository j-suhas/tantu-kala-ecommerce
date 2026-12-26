// The normal site with the three closed pages open, for a test: REQUESTS_OPEN, STATUS_OPEN and PAYLINK_OPEN. It changes
// what Vite reads, never a file, and refuses to write anywhere but uat/.
import site from '../../../astro.config.mjs';

if (!process.argv.some((a) => /^uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');

const SWITCHES = { 'request/open.ts': 'REQUESTS_OPEN', 'status/open.ts': 'STATUS_OPEN', 'paylink/open.ts': 'PAYLINK_OPEN' };
const swap = {
  name: 'tk-test-switches',
  enforce: 'pre',
  transform(code, id) {
    const file = id.split('?')[0].replace(/\\/g, '/');
    const name = Object.entries(SWITCHES).find(([end]) => file.endsWith(`/src/components/${end}`))?.[1];
    if (!name) return;
    if (!code.includes(`${name} = false`) && !code.includes(`${name} = true`)) throw new Error(`${name} is not in ${file}`);
    return code.replace(`${name} = false`, `${name} = true`);
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
