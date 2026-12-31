// Read only. For each season: is the shop order and are the home tiles the same as without seasons?
// Run from the repository: npx vite-node work/SEASON-1/parity.mjs
import raw from '../../src/data/products.json';
import { buildCatalog } from '../../src/lib/catalog.ts';
import { sortProducts } from '../../src/lib/filters.ts';
import { homeChoices, seasonNote, seasonOrder, seasonStanding } from '../../src/lib/season.ts';
import { activeSeason, SEASON_HOMES } from '../../src/config/seasons.mjs';
import { taxonomy } from '../../src/config/taxonomy.mjs';
import { collectionTiles } from '../../src/components/home/tiles.ts';

const catalog = buildCatalog(raw, taxonomy);
const today = sortProducts(catalog, 'featured').map((p) => p.slug);
const visible = raw.filter((p) => catalog.some((c) => c.slug === p.slug));
const tilesOf = (list) => collectionTiles(list, taxonomy.types).map((t) => `${t.type}:${t.entry.slug}`).join(' ');

console.log(`active season: ${activeSeason}`);
for (const { slug: season } of taxonomy.occasions) {
  const ordered = seasonOrder(catalog, season).map((p) => p.slug);
  const counts = {};
  for (const p of catalog) counts[seasonStanding(p, season)] = (counts[seasonStanding(p, season)] ?? 0) + 1;
  const home = homeChoices(catalog, season, SEASON_HOMES);
  const reordered = ordered.map((s) => visible.find((p) => p.slug === s));
  console.log(season, JSON.stringify(counts));
  console.log(`  shop order as today: ${ordered.join() === today.join()}; tiles as today: ${tilesOf(reordered) === tilesOf(visible)}`);
  console.log(`  home: hero ${home.hero ? 'yes' : 'no'}, ${home.featured.length} featured; out-of-season notes: ${catalog.filter((p) => seasonNote(p, season, taxonomy.occasions)).length}`);
}
