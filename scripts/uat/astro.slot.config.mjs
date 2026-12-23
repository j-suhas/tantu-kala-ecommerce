// The same site as astro.config.mjs with one difference: each slot's development server keeps its own
// Vite cache. Two servers sharing node_modules/.vite break each other's module loads (R2-TESTISO).
// Used by uat.mjs for TK_UAT_SLOT > 0 and in CI only; test-only.
import site from '../../astro.config.mjs';

export default { ...site, vite: { ...site.vite, cacheDir: process.env.TK_VITE_CACHE } };
