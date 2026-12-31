// The owner's guide (docs/v2/guides/ADD-CONTENT.md) must stay true: every example goes through the real check.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { campaignProblems } from '../../src/lib/campaign.ts';
import { collectionProblems } from '../../src/lib/collections.ts';
import { auditProducts, validateProducts } from '../../src/lib/content.ts';
import { findJsonProblem } from '../../src/lib/content-json.ts';
import { seasonProblems } from '../../src/lib/season.ts';
import { taxonomy } from '../../src/config/taxonomy.mjs';

const guide = readFileSync('docs/v2/guides/ADD-CONTENT.md', 'utf8').replace(/\r\n/g, '\n');
const blocks = (start: string) =>
  [...guide.matchAll(/^```([^\n]+)\n([\s\S]*?)^```$/gm)].filter(([, info]) => info.startsWith(start)).map(([, info, text]) => ({ info, text }));

describe('the examples in the owner guide', () => {
  const json = blocks('json');

  test('there is one for a product, a set and a personalised piece, and each json block is an example', () => {
    expect([...new Set(json.map((b) => b.info))].sort()).toEqual(['json example personalised', 'json example product', 'json example set']);
    expect(json.length).toBeGreaterThanOrEqual(4);
  });

  test('pasted into the product file as told, they pass the check without a warning about any of them', () => {
    const file = `[\n${json.map((b) => b.text.trim()).join(',\n')}\n]`;
    expect(findJsonProblem(file)).toBeNull();
    const products = JSON.parse(file);
    // Photo names follow the slug, as the guide says, so a slip in an example cannot hide.
    const photo = new RegExp(`^(${products.map((p: { slug: string }) => p.slug).join('|')})(-side)?\\.(jpg|webp)$`);
    expect(validateProducts(products, taxonomy, (f: string) => photo.test(f))).toEqual([]);
    const slugs = products.map((p: { slug: string }) => p.slug);
    const warned = auditProducts(products, taxonomy).filter((w) => /missing|empty|space|not a field|does not read|includes|pieces/.test(w.message));
    expect(warned.filter((w) => slugs.some((s: string) => w.message.startsWith(s)))).toEqual([]);
  });

  test('the festival passes the festival check', () => {
    const [festival, ...others] = blocks('js example festival');
    expect(others).toEqual([]);
    const entry = new Function(`return (${festival.text})`)();
    expect(campaignProblems([entry], { occasions: taxonomy.occasions })).toEqual([]);
  });

  test('the two examples for the big picture pass the season check once their web copies are there', () => {
    const examples = blocks('js example scene').map((b) => b.text);
    expect(examples).toHaveLength(2);
    const config = new Function(`${examples.join('\n').replace(/^export /gm, '')}\nreturn { activeSeason: 'diwali', HOME_SCENE, SEASON_HOMES };`)();
    const names = [...guide.matchAll(/npm run scene -- "[^"]+" ([a-z-]+)/g)].map(([, name]) => name);
    const images = names.flatMap((name) => [`${name}-480.webp`, `${name}-480.jpg`]);
    expect(seasonProblems(config, { occasions: taxonomy.occasions, products: [], images })).toEqual([]);
  });

  test('the collection example passes the collection check when a piece has its tag', () => {
    const [example, ...others] = [...guide.matchAll(/^```js\n([\s\S]*?)^```$/gm)];
    expect(others).toEqual([]);
    const entry = new Function(`return (${example[1].trim().replace(/,$/, '')})`)();
    const piece = { slug: 'x', name: 'X', price: 1, image: 'x.jpg', status: 'available', tags: ['type:rakhis', ...entry.query.tags] };
    expect(collectionProblems([entry], { taxonomy, products: [piece, { ...piece, slug: 'y', tags: ['type:rakhis'] }] })).toEqual({ problems: [], warnings: [] });
  });

  test('the tag lists are the ones of taxonomy.mjs', () => {
    for (const t of taxonomy.types) expect(guide).toContain(`\`type:${t.slug}\``);
    for (const o of taxonomy.occasions) expect(guide).toContain(`\`occasion:${o.slug}\``);
    const named = new Set([...guide.matchAll(/`type:([a-z-]+)`/g)].map((m) => m[1]));
    expect([...named].sort()).toEqual(taxonomy.types.map((t: { slug: string }) => t.slug).sort());
  });
});

test('the build and the check stop on a product without tags', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(scripts.build).toContain('&& node scripts/validate-content.mjs --strict && node scripts/build-site.mjs');
  expect(scripts['check:content']).toBe('node scripts/validate-content.mjs --strict');
});
