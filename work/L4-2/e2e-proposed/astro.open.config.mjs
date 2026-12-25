// The test build of L4-1 (the switch is open), and with the new bag: the bulk form fills itself from that one. With
// TK_ORDERING=old it stays the old cart, as the shop is today. Nothing is written to a file.
import open from '../../L4-1/e2e-proposed/astro.open.config.mjs';

const ordering = process.env.TK_ORDERING ?? 'whatsapp';
const bag = {
  name: 'tk-test-bag',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]config[\\/]site\.mjs$/.test(id.split('?')[0])) return;
    if (!/ordering: '\w+'/.test(code)) throw new Error('site.mjs has no ordering any more');
    return code.replace(/ordering: '\w+'/, `ordering: '${ordering}'`);
  },
};
export default { ...open, vite: { ...open.vite, plugins: [...open.vite.plugins, bag] } };
