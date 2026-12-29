// SEASON-1: one value switches the season. Every product here is made up.
import { describe, expect, test } from 'vitest';
import { featuredChoices, homeScene, sceneWidths, seasonNote, seasonOrder, seasonProblems, seasonStanding, withSeasonRank } from '../../src/lib/season';
import { sortProducts } from '../../src/lib/filters';
import type { ProductSummary } from '../../src/lib/catalog';

const occasions = [
  { slug: 'spring-fair', label: 'Spring fair' },
  { slug: 'lamp-week', label: 'Lamp week' },
];

let at = 0;
function piece(slug: string, over: Partial<ProductSummary> = {}): ProductSummary {
  return {
    slug,
    name: `Name of ${slug}`,
    image: `${slug}.jpg`,
    price: 100,
    payable: 100,
    types: [],
    occasions: [],
    anyOccasion: false,
    materials: [],
    status: 'made-to-order',
    featured: at++,
    ...over,
  };
}
const spring = (slug: string, over: Partial<ProductSummary> = {}) => piece(slug, { occasions: ['spring-fair'], ...over });
const lamp = (slug: string, over: Partial<ProductSummary> = {}) => piece(slug, { occasions: ['lamp-week'], ...over });
const slugs = (list: { slug: string }[]) => list.map((p) => p.slug);

describe('where a piece stands in a season', () => {
  test('in season when it carries the occasion, also beside "any"', () => {
    expect(seasonStanding(spring('a'), 'spring-fair')).toBe('in-season');
    expect(seasonStanding(spring('a', { anyOccasion: true }), 'spring-fair')).toBe('in-season');
  });
  test('year-round with "any" or with no occasion', () => {
    expect(seasonStanding(piece('a', { anyOccasion: true }), 'spring-fair')).toBe('year-round');
    expect(seasonStanding(piece('a'), 'spring-fair')).toBe('year-round');
    expect(seasonStanding(lamp('a', { anyOccasion: true }), 'spring-fair')).toBe('year-round');
  });
  test('out of season when it is only for other occasions', () => {
    expect(seasonStanding(lamp('a'), 'spring-fair')).toBe('out-of-season');
  });
});

describe('the "Featured" order of a season', () => {
  const list = [
    lamp('lamp-1'),
    piece('plain-1'),
    spring('spring-sold', { status: 'sold-out' }),
    spring('spring-1'),
    piece('plain-sold', { status: 'sold-out' }),
    spring('spring-2'),
    lamp('lamp-2'),
    piece('plain-2', { anyOccasion: true }),
  ];

  test('in season, year-round, out of season, data order inside each, sold out last of all', () => {
    expect(slugs(seasonOrder(list, 'spring-fair'))).toEqual([
      'spring-1', 'spring-2', 'plain-1', 'plain-2', 'lamp-1', 'lamp-2', 'spring-sold', 'plain-sold',
    ]);
  });
  test('another season gives another order', () => {
    expect(slugs(seasonOrder(list, 'lamp-week'))).toEqual([
      'lamp-1', 'lamp-2', 'plain-1', 'plain-2', 'spring-1', 'spring-2', 'plain-sold', 'spring-sold',
    ]);
  });
  test('leaves the list and the data positions alone', () => {
    const before = list.map((p) => ({ ...p }));
    const out = seasonOrder(list, 'spring-fair');
    expect(list).toEqual(before);
    expect(out.find((p) => p.slug === 'spring-1')!.featured).toBe(before[3].featured);
  });
  test('a ranked list gives the same order from sortProducts, which the browser uses', () => {
    const ranked = withSeasonRank(list, 'spring-fair');
    expect(slugs(sortProducts(ranked, 'featured'))).toEqual(slugs(seasonOrder(list, 'spring-fair')));
    expect(slugs(ranked)).toEqual(slugs(list));
  });
  test('price sorts are not touched: equal prices stay in data order', () => {
    const ranked = withSeasonRank(list, 'spring-fair');
    for (const sort of ['price-asc', 'price-desc', 'new'] as const) {
      expect(slugs(sortProducts(ranked, sort))).toEqual(slugs(sortProducts(list, sort)));
    }
  });
});

const SCENE = { image: 'fair', phoneImage: 'fair-phone', alt: 'A made-up fair' };
const DEFAULT_SCENE = { image: 'threads', phoneImage: 'threads-phone', alt: 'Made-up threads' };

describe('the big picture on the home page', () => {
  test('the default scene, for a season without its own', () => {
    expect(homeScene('lamp-week', { 'spring-fair': { scene: SCENE } }, DEFAULT_SCENE)).toEqual(DEFAULT_SCENE);
    expect(homeScene('spring-fair', { 'spring-fair': { featured: ['a'] } }, DEFAULT_SCENE)).toEqual(DEFAULT_SCENE);
    expect(homeScene('spring-fair', undefined, DEFAULT_SCENE)).toEqual(DEFAULT_SCENE);
  });
  test('the scene of the season replaces the default as a whole', () => {
    expect(homeScene('spring-fair', { 'spring-fair': { scene: SCENE } }, DEFAULT_SCENE)).toEqual(SCENE);
  });
  test('widths: smallest first, only of that name, other files ignored', () => {
    const files = ['fair-1200.webp', 'fair-1200.jpg', 'fair-480.jpg', 'fair-480.webp', 'fair-phone-300.webp', 'fair-phone-300.jpg', 'fair.jpg', 'my-fair-99.jpg'];
    expect(sceneWidths(files, 'fair')).toEqual([480, 1200]);
    expect(sceneWidths(files, 'fair-phone')).toEqual([300]);
    expect(sceneWidths(files, 'fai.')).toEqual([]);
  });
});

describe('featured pieces', () => {
  test('a list for the season is used exactly as written', () => {
    const catalog = [spring('a'), spring('b', { status: 'sold-out' }), lamp('c')];
    expect(featuredChoices(catalog, 'spring-fair', { 'spring-fair': { featured: ['b', 'a'] } })).toEqual(['b', 'a']);
  });
  test('an entry with only a scene picks its pieces like a season without an entry', () => {
    expect(featuredChoices([spring('a'), lamp('b')], 'spring-fair', { 'spring-fair': { scene: SCENE } })).toEqual(['a']);
  });
  test('without an entry: orderable pieces with a photo, in season first, four at most', () => {
    const catalog = [
      piece('plain-1'),
      spring('sold', { status: 'sold-out' }),
      spring('no-photo', { image: '' }),
      lamp('other'),
      spring('s1'),
      piece('plain-2'),
      spring('s2'),
      piece('plain-3'),
    ];
    expect(featuredChoices(catalog, 'spring-fair', {})).toEqual(['s1', 's2', 'plain-1', 'plain-2']);
  });
  test('takes only the first four in-season pieces', () => {
    const catalog = ['a', 'b', 'c', 'd', 'e'].map((s) => spring(s));
    expect(featuredChoices(catalog, 'spring-fair', undefined)).toEqual(['a', 'b', 'c', 'd']);
  });
  test('a season with no pieces shows everyday ones, and no piece of another season beside them', () => {
    const catalog = [spring('a'), piece('plain')];
    expect(featuredChoices(catalog, 'lamp-week', {})).toEqual(['plain']);
  });
  test('only pieces of another season: they fill the home page', () => {
    expect(featuredChoices([spring('a'), spring('b')], 'lamp-week', {})).toEqual(['a', 'b']);
  });
  test('nothing that can be ordered: an empty list', () => {
    const catalog = [spring('a', { status: 'sold-out' }), piece('b', { image: '' })];
    expect(featuredChoices(catalog, 'lamp-week', {})).toEqual([]);
  });
});

describe('the note on an out-of-season piece', () => {
  test('names the occasion the piece is for', () => {
    expect(seasonNote(lamp('a'), 'spring-fair', occasions)).toBe('Made for Lamp week');
  });
  test('none for an in-season or a year-round piece', () => {
    expect(seasonNote(spring('a'), 'spring-fair', occasions)).toBeNull();
    expect(seasonNote(piece('a'), 'spring-fair', occasions)).toBeNull();
  });
});

describe('the build check', () => {
  const products = [
    { slug: 'blue-thing', status: 'available' },
    { slug: 'red-thing', status: 'sold-out' },
    { slug: 'gone-thing', status: 'hidden' },
  ];
  const good = { scene: SCENE, featured: ['blue-thing', 'red-thing'] };
  const images = ['threads', 'threads-phone', 'fair', 'fair-phone'].flatMap((name) => [`${name}-480.webp`, `${name}-480.jpg`]);
  const check = (season: unknown, homes: unknown, scene: unknown = DEFAULT_SCENE, files = images) =>
    seasonProblems({ activeSeason: season, HOME_SCENE: scene, SEASON_HOMES: homes }, { occasions, products, images: files });
  const one = (over: Record<string, unknown>) => check('spring-fair', { 'spring-fair': { ...good, ...over } });

  test('passes a good file, with or without home choices', () => {
    expect(check('spring-fair', { 'spring-fair': good })).toEqual([]);
    expect(check('spring-fair', { 'spring-fair': { scene: SCENE } })).toEqual([]);
    expect(check('spring-fair', { 'spring-fair': { featured: ['blue-thing'] } })).toEqual([]);
    expect(check('lamp-week', {})).toEqual([]);
    expect(check('lamp-week', undefined)).toEqual([]);
  });

  test.each([['spring'], [undefined], [7]])('unknown season %j says what to write', (season) => {
    const [problem, ...more] = check(season, {});
    expect(more).toEqual([]);
    expect(problem).toContain('src/config/seasons.mjs: activeSeason');
    expect(problem).toContain('"spring-fair", "lamp-week"');
  });

  test('home choices under an unknown season', () => {
    expect(check('spring-fair', { 'sprng-fair': good }).join('\n')).toContain(
      'SEASON_HOMES: "sprng-fair" is not a season. Write one of "spring-fair", "lamp-week"',
    );
  });

  test.each([[[]], ['x'], [null]])('home choices that are %j, not a group', (homes) => {
    expect(check('spring-fair', homes).join('\n')).toContain('{}');
  });

  test('an entry that is not a group', () => {
    expect(check('spring-fair', { 'spring-fair': ['blue-thing'] }).join('\n')).toContain('home choices for "spring-fair"');
  });

  test.each([
    [{ scene: 'fair' }, 'write the scene as { image: ..., phoneImage: ..., alt: ... }'],
    [{ scene: { ...SCENE, alt: '  ' } }, 'alt is missing'],
    [{ scene: { ...SCENE, image: 'fairr' } }, 'image "fairr" has no files in public/images/home/'],
    [{ scene: { ...SCENE, phoneImage: undefined } }, 'phoneImage is missing'],
    [{ scene: { ...SCENE, image: 'Spring fair' } }, 'may only have small letters, digits and single hyphens'],
    [{ scene: { ...SCENE, photo: 'x' } }, 'remove "photo"'],
    [{ hero: 'blue-thing' }, 'remove "hero"'],
    [{ featured: 'blue-thing' }, 'featured must be a list'],
    [{ featured: [] }, 'featured must be a list'],
    [{ featured: ['blue-thing', 'nothing'] }, 'featured "nothing" is not a product'],
    [{ featured: ['gone-thing'] }, 'featured "gone-thing" is hidden'],
    [{ featured: ['blue-thing', 'blue-thing'] }, 'featured "blue-thing" is listed twice'],
    [{ featured: ['blue-thing', , 'red-thing'] }, 'two commas'],
    [{ heros: 'blue-thing' }, 'remove "heros"'],
  ])('%j fails with its own message', (over, words) => {
    const problems = one(over);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('src/config/seasons.mjs: home choices for "spring-fair": ');
    expect(problems[0]).toContain(words);
  });

  test('the default scene: missing altogether, missing file, missing text', () => {
    const one = (scene: unknown, files = images) => {
      const problems = check('spring-fair', {}, scene, files);
      expect(problems).toHaveLength(1);
      return problems[0];
    };
    expect(check('spring-fair', {}, null).join('\n')).toContain('src/config/seasons.mjs: HOME_SCENE: write the scene as');
    expect(one({ ...DEFAULT_SCENE, alt: '' })).toContain('src/config/seasons.mjs: HOME_SCENE: alt is missing. Write one sentence that says what the picture shows.');
    expect(one({ ...DEFAULT_SCENE, phoneImage: 'thread-phone' })).toContain('phoneImage "thread-phone" has no files in public/images/home/. Check the spelling');
    expect(one({ ...DEFAULT_SCENE, image: 'threads-480.jpg' })).toContain('Write "threads", without the width and the ending');
    expect(one(DEFAULT_SCENE, images.filter((f) => f !== 'threads-480.webp'))).toContain('threads-480.webp is missing in public/images/home/');
  });

  test('checks the seasons that are not active too, so a later switch cannot surprise', () => {
    expect(check('spring-fair', { 'lamp-week': { ...good, featured: ['gone-thing'] } })).toHaveLength(1);
  });

  test('a status written in capitals still counts as hidden', () => {
    const problems = seasonProblems({ activeSeason: 'spring-fair', HOME_SCENE: DEFAULT_SCENE, SEASON_HOMES: { 'spring-fair': good } }, {
      occasions,
      images,
      products: [{ slug: 'blue-thing', status: ' Hidden ' }, { slug: 'red-thing' }],
    });
    expect(problems.join('\n')).toContain('"blue-thing" is hidden');
  });
});
