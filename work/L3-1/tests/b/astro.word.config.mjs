// The normal site with any word as the switch `ordering` (the proposed config takes only the three known ones).
import site from '../../../../astro.config.mjs';

const word = process.env.TK_WORD ?? '';
if (!process.argv.some((a) => /^uat[\\/]/.test(a))) throw new Error('A test build goes to uat/ only.');
const swap = {
  name: 'tk-test-word',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]src[\\/]config[\\/]site\.mjs$/.test(id.split('?')[0])) return;
    const out = code.replace(/^(\s*ordering: )'\w+',$/m, `$1${JSON.stringify(word)},`);
    if (!out.includes(`ordering: ${JSON.stringify(word)}`)) throw new Error('The switch was not found.');
    return out;
  },
};
export default { ...site, vite: { ...site.vite, plugins: [...(site.vite?.plugins ?? []), swap] } };
