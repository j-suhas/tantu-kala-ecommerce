/**
 * The season customers land on (SEASON-1, D-120) and the big picture of the home page (HOME-HERO,
 * D-143). Pure: no file access, no DOM. The choices are written in `src/config/seasons.mjs`.
 *
 * Only types are imported from catalog.ts, so this file also runs in the content check of the build.
 */
import type { ProductSummary } from './catalog';
import { sortProducts } from './filters.ts';

export type SeasonStanding = 'in-season' | 'year-round' | 'out-of-season';

/** A big picture for the home page. The names stand for files in public/images/home/, without width and ending. */
export interface HomeScene {
  image: string;
  phoneImage: string;
  alt: string;
}

/** Home page choices for one season, as written in the config. */
export interface SeasonHome {
  scene?: HomeScene;
  featured?: string[];
}

interface Occasion {
  slug: string;
  label: string;
}

type Tagged = Pick<ProductSummary, 'occasions' | 'anyOccasion'>;

/** How many pieces to feature when the season has no list of its own. */
const FEATURED = 4;
const RANK: Record<SeasonStanding, number> = { 'in-season': 0, 'year-round': 1, 'out-of-season': 2 };

export function seasonStanding(product: Tagged, season: string): SeasonStanding {
  if (product.occasions.includes(season)) return 'in-season';
  return product.anyOccasion || product.occasions.length === 0 ? 'year-round' : 'out-of-season';
}

/**
 * The same list, each piece marked with its place in the season. `sortProducts(list, 'featured')`
 * then gives the season order, at build time and in the browser. Price sorts do not read the mark.
 */
export function withSeasonRank<T extends Tagged>(list: readonly T[], season: string): (T & { seasonRank: number })[] {
  return list.map((product) => ({ ...product, seasonRank: RANK[seasonStanding(product, season)] }));
}

/** In season, year-round, out of season, data order inside each; sold out last of the whole list. */
export function seasonOrder(list: readonly ProductSummary[], season: string): ProductSummary[] {
  return sortProducts(withSeasonRank(list, season), 'featured');
}

/** The season's own scene, otherwise the default one. */
export function homeScene(season: string, homes: Record<string, SeasonHome> | undefined, fallback: HomeScene): HomeScene {
  return homes?.[season]?.scene ?? fallback;
}

/** The widths a picture of public/images/home/ comes in, smallest first, read from its file names. */
export function sceneWidths(files: readonly string[], name: string): number[] {
  const widths = files.flatMap((file) => {
    const [, base, width] = /^(.+)-(\d+)\.(?:webp|jpg)$/.exec(file) ?? [];
    return base === name ? [Number(width)] : [];
  });
  return [...new Set(widths)].sort((a, b) => a - b);
}

/**
 * The season's own list, exactly as written. Without one: the first four orderable pieces with a
 * photo, in-season ones before year-round ones. Only when there is none of either, pieces of other
 * seasons. No page calls this yet (SEASON-1 B).
 */
export function featuredChoices(
  catalog: readonly ProductSummary[],
  season: string,
  homes: Record<string, SeasonHome> | undefined,
): string[] {
  const own = homes?.[season]?.featured;
  if (own) return [...own];

  const showable = catalog.filter((p) => p.status !== 'sold-out' && p.image);
  const fitting = (['in-season', 'year-round'] as const).flatMap((standing) => showable.filter((p) => seasonStanding(p, season) === standing));
  return (fitting.length ? fitting : showable).slice(0, FEATURED).map((p) => p.slug);
}

/** "Made for <occasion>" on a piece that is out of season, otherwise null. */
export function seasonNote(product: Tagged, season: string, occasions: readonly Occasion[]): string | null {
  if (seasonStanding(product, season) !== 'out-of-season') return null;
  const label = occasions.find((o) => o.slug === product.occasions[0])?.label;
  return label ? `Made for ${label}` : null;
}

/* ------------------------------- Build check ------------------------------- */

const FILE = 'src/config/seasons.mjs';
const FIELDS = ['scene', 'featured'];
const SCENE_FIELDS = ['image', 'phoneImage', 'alt'];
const SCENE_FOLDER = 'public/images/home/';

const isGroup = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function sceneProblems(scene: unknown, images: readonly string[]): string[] {
  if (!isGroup(scene)) return ['write the scene as { image: ..., phoneImage: ..., alt: ... }.'];
  const problems = Object.keys(scene)
    .filter((key) => !SCENE_FIELDS.includes(key))
    .map((key) => `remove "${key}". A scene has only ${SCENE_FIELDS.join(', ')}.`);

  for (const field of ['image', 'phoneImage']) {
    const name = scene[field];
    if (typeof name !== 'string' || !name.trim()) {
      problems.push(`${field} is missing. Write the name of a picture in ${SCENE_FOLDER}, such as 'yarn-trio'.`);
      continue;
    }
    const plain = name.replace(/(-\d+)?\.(webp|jpe?g|png)$/i, '');
    if (plain !== name) {
      problems.push(`${field} "${name}" is a file name. Write "${plain}", without the width and the ending.`);
      continue;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
      problems.push(`${field} "${name}" may only have small letters, digits and single hyphens, such as yarn-trio. Rename the files too.`);
      continue;
    }
    const widths = sceneWidths(images, name);
    if (!widths.length) {
      problems.push(`${field} "${name}" has no files in ${SCENE_FOLDER}. Check the spelling, or make them with: npm run scene -- "path/to/picture.png" ${name}`);
    }
    for (const file of widths.flatMap((w) => [`${name}-${w}.webp`, `${name}-${w}.jpg`])) {
      if (!images.includes(file)) problems.push(`${file} is missing in ${SCENE_FOLDER}. Each width needs a .webp and a .jpg file.`);
    }
  }
  if (typeof scene.alt !== 'string' || !scene.alt.trim()) {
    problems.push('alt is missing. Write one sentence that says what the picture shows.');
  }
  return problems;
}

/** Everything wrong with the season file, in plain words; `[]` when the build may go on. */
export function seasonProblems(
  config: { activeSeason?: unknown; HOME_SCENE?: unknown; SEASON_HOMES?: unknown },
  { occasions, products, images }: {
    occasions: readonly Occasion[];
    products: readonly { slug?: unknown; status?: unknown }[];
    /** File names in public/images/home/. */
    images: readonly string[];
  },
): string[] {
  const { activeSeason, SEASON_HOMES: homes } = config;
  const problems: string[] = [];
  const bad = (text: string) => problems.push(`${FILE}: ${text}`);
  const known = occasions.map((o) => o.slug);
  const choices = known.map((slug) => `"${slug}"`).join(', ');
  const status = new Map(products.map((p) => [p.slug, String(p.status ?? '').trim().toLowerCase()]));

  if (typeof activeSeason !== 'string' || !known.includes(activeSeason)) {
    const found = typeof activeSeason === 'string' ? `is "${activeSeason}"` : 'is missing';
    bad(`activeSeason ${found}. Write one of ${choices} (the list is in src/config/taxonomy.mjs).`);
  }
  for (const text of sceneProblems(config.HOME_SCENE, images)) bad(`HOME_SCENE: ${text}`);
  if (homes === undefined) return problems;
  if (!isGroup(homes)) {
    bad('SEASON_HOMES must be written between { and }. Write {} for no choices of your own.');
    return problems;
  }

  // Every entry, not only the active one: a later switch must not surprise.
  for (const [season, entry] of Object.entries(homes)) {
    if (!known.includes(season)) {
      bad(`SEASON_HOMES: "${season}" is not a season. Write one of ${choices}.`);
      continue;
    }
    const say = (text: string) => bad(`home choices for "${season}": ${text}`);
    if (!isGroup(entry)) {
      say('write them as { scene: { ... }, featured: [...] }, or remove the entry.');
      continue;
    }
    for (const key of Object.keys(entry)) {
      if (!FIELDS.includes(key)) say(`remove "${key}". An entry has only ${FIELDS.join(', ')}.`);
    }

    const piece = (field: string, slug: string) => {
      if (!status.has(slug)) say(`${field} "${slug}" is not a product. Write the "slug" of a product, exactly as in the product file.`);
      else if (status.get(slug) === 'hidden') say(`${field} "${slug}" is hidden. Write the slug of a product the shop shows.`);
    };
    const { scene, featured } = entry;
    if (scene !== undefined) sceneProblems(scene, images).forEach((text) => say(`scene: ${text}`));
    if (featured === undefined) continue;
    if (!Array.isArray(featured) || featured.length === 0) {
      say(`featured must be a list of product slugs between [ and ], such as ['first-slug', 'second-slug'].`);
      continue;
    }
    const seen = new Set<string>();
    // Array.from, not forEach on the list: forEach skips the hole that a doubled comma leaves.
    for (const slug of Array.from(featured as unknown[])) {
      if (typeof slug !== 'string') say('featured has an entry that is not a slug. Write each slug in quotes and look for two commas in a row.');
      else if (seen.has(slug)) say(`featured "${slug}" is listed twice. List it once.`);
      else {
        seen.add(slug);
        piece('featured', slug);
      }
    }
  }
  return problems;
}
