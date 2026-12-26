// Test-only. Builds the site with made-up festivals and pieces, into a throwaway folder.
// The switch is a Vite plugin that exists only in this file: it answers for campaigns.mjs and
// products.json in memory. Nothing in src/ or in `npm run build` can turn it on, and neither file
// on disk is touched.
//
// Usage (from the repository root): node <this file> <outDir> [empty | fixtures.json]
//   (nothing)      two made-up festivals, and a made-up piece of every home tile type
//   empty          no festival; two home tile types (rakhis, jewellery), every piece discounted
//   fixtures.json  { "campaigns": [...], "products": [...] }, for one test's own scenario
import { build } from 'astro';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const outDir = resolve(process.argv[2]);
const scenario = process.argv[3];
// Never the live order address in a test build; and never dist/, which could be deployed.
process.env.PUBLIC_ORDER_WEBHOOK_URL = 'http://localhost:9/fixture-order';
process.env.PUBLIC_API_URL = 'http://localhost:9/fixture-order';
if (outDir === resolve('dist')) throw new Error('A fixture build never goes into dist/.');

const campaign = (id, occasion, start, cutoff, end, bannerText) => ({
  id, name: id, occasionTag: `occasion:${occasion}`,
  startISO: `${start}+05:30`, cutoffISO: `${cutoff}+05:30`, endISO: `${end}+05:30`, bannerText,
});
// Far-off years, so the tests do not expire. Diwali is running when the site is built; Navratri is not yet.
// Navratri has a second run that starts the moment the first one ends. Ganesh Chaturthi has no piece at all,
// and the nearest cutoff, so it would take the header line if it were not hidden.
const campaigns = [
  campaign('ganesh-2099', 'ganesh-chaturthi', '2026-01-01T00:00', '2099-10-19T23:59', '2099-10-28T23:59', 'Fixture Ganesh line'),
  campaign('diwali-2099', 'diwali', '2026-01-01T00:00', '2099-10-20T23:59', '2099-10-29T23:59', 'Fixture <b>banner</b>: order by 20 October'),
  campaign('navratri-2098', 'navratri', '2098-09-01T00:00', '2098-10-01T23:59', '2098-10-10T23:59', 'Fixture Navratri line'),
  campaign('navratri-2098-b', 'navratri', '2098-10-10T23:59', '2098-10-20T23:59', '2098-10-25T23:59', 'Fixture second Navratri line'),
];

const real = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
const fixture = (slug, name, type, extra = {}) => ({
  slug, name, price: 500, image: real[0].image, status: 'made_to_order',
  shortDescription: 'Fixture', description: 'Fixture', tags: [`type:${type}`, 'occasion:diwali'], ...extra,
});
const emptied = ['occasion:ganesh-chaturthi', 'occasion:any'];
const made = [
  ...real.map((p) => ({ ...p, tags: (p.tags ?? []).filter((t) => !emptied.includes(t)) })),
  fixture('fixture-full-price', 'Fixture full-price piece', 'home-decor'),
  fixture('fixture-set', 'Fixture set', 'gifts-combos', { includes: [real[0].slug, 'fixture-full-price'] }),
  fixture('fixture-rakhi', 'Fixture rakhi', 'rakhis', { tags: ['type:rakhis', 'occasion:diwali', 'occasion:navratri'] }),
  fixture('fixture-bracelet', 'Fixture bracelet', 'jewellery'),
];

function chosen() {
  if (!scenario) return { campaigns, products: made };
  if (scenario === 'empty') {
    // Only two types whatever the shop sells, so a new product or type never changes this build's shape.
    const isKept = (t) => !t.startsWith('type:') || ['type:rakhis', 'type:jewellery'].includes(t);
    const products = [...real.filter((p) => (p.tags ?? []).some((t) => t.startsWith('type:') && isKept(t))), made.at(-2), made.at(-1)];
    return {
      campaigns: [],
      products: products.map(({ includes, ...p }) => ({ ...p, tags: p.tags.filter(isKept), discountPercent: 10 })),
    };
  }
  return JSON.parse(readFileSync(scenario, 'utf8'));
}
const data = chosen();

const answers = {
  '/src/config/campaigns.mjs': `export const CAMPAIGNS = ${JSON.stringify(data.campaigns)};`,
  '/src/data/products.json': JSON.stringify(data.products),
};
const used = new Set();

await build({
  root: process.cwd(),
  outDir,
  logLevel: 'error',
  vite: {
    plugins: [
      {
        name: 'l2-1-fixtures',
        enforce: 'pre',
        load(id) {
          const hit = Object.keys(answers).find((end) => id.replaceAll('\\', '/').endsWith(end));
          if (!hit) return null;
          used.add(hit);
          return answers[hit];
        },
      },
    ],
  },
});
if (used.size !== 2) throw new Error(`Fixtures not used: the build read ${[...used].join(', ') || 'neither file'}.`);

// The same two steps npm run build takes, so a fixture page is held to the same CSP.
for (const script of ['scripts/csp-hashes.mjs', 'scripts/check-csp.mjs']) {
  const run = spawnSync(process.execPath, [script, outDir], { stdio: 'inherit' });
  if (run.status !== 0) process.exit(1);
}
