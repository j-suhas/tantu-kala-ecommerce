/**
 * Which home tiles show, from the product data (D-139). A type's tile needs a visible piece of that
 * type with a photo. Gifts & combos also needs a piece that says what it includes.
 */
export interface TileEntry {
  slug: string;
  name: string;
  image: string;
  tags?: string[];
  includes?: string[];
}

export interface Tile {
  type: string;
  label: string;
  blurb: string;
  alt: string;
  entry: TileEntry;
}

/** Order on the page, and the photo and words already approved for a type. */
const CHOSEN = [
  { type: 'rakhis', slug: 'moti-bracelet-rakhi-terracotta', alt: 'A terracotta and ivory crocheted moti bracelet rakhi', blurb: 'Crochet rakhis, made to order' },
  { type: 'gifts-combos', slug: 'vitthal-rakhumai-rakhi-set', alt: 'A yellow tilak rakhi and a maroon crescent rakhi, a matching pair', blurb: 'Matching sets and pairs' },
  { type: 'jewellery', slug: '', alt: '', blurb: '' },
  { type: 'home-decor', slug: '', alt: '', blurb: '' },
];

/** `entries` are the visible products only. */
export function collectionTiles(entries: TileEntry[], types: { slug: string; label: string }[]): Tile[] {
  const rest = types.filter((t) => !CHOSEN.some((c) => c.type === t.slug)).map((t) => ({ type: t.slug, slug: '', alt: '', blurb: '' }));
  const hasSets = entries.some((e) => Array.isArray(e.includes) && e.includes.length > 0);
  const used = new Set<string>();
  return [...CHOSEN, ...rest].flatMap(({ type, slug, alt, blurb }) => {
    const label = types.find((t) => t.slug === type)?.label;
    const ofType = entries.filter((e) => e.image && e.tags?.includes(`type:${type}`));
    if (!label || ofType.length === 0 || (type === 'gifts-combos' && !hasSets)) return [];
    const chosen = ofType.find((e) => e.slug === slug);
    const entry = chosen ?? ofType.find((e) => !used.has(e.image)) ?? ofType[0];
    used.add(entry.image);
    // The approved description belongs to its own photo; any other photo is named by its product.
    return [{ type, label, blurb, entry, alt: chosen ? alt : entry.name }];
  });
}
