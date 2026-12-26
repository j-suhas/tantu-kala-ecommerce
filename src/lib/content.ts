/**
 * Content checks (F-2; CAT-1, CAT-4, NFR-6). Pure: no file access. The caller passes in
 * `imageExists`, so tests need no disk and the build script does the reading.
 * Rules: LLD-03 section 6.
 */
import { SLUG_MAX, SLUG_RE } from '../config/taxonomy.mjs';

export interface TaxonomyConfig {
  types: { slug: string; label: string }[];
  occasions: { slug: string; label: string }[];
}

export interface ContentError {
  slug: string;
  field: string;
  message: string;
  /** True when the product has no type:/occasion: tags at all (not yet tagged, task C-1). */
  legacy: boolean;
}

export interface AuditWarning {
  rule:
    | 'no-occasion'
    | 'thin-facet'
    | 'overlap'
    | 'hidden'
    | 'only-listing'
    | 'name-space'
    | 'unknown-field'
    | 'missing-text'
    | 'combo-unavailable'
    | 'combo-pieces';
  message: string;
  slug?: string;
  facet?: string;
  facets?: string[];
}

// Loose input: the JSON file is untrusted data, so every field is checked at run time.
type RawProduct = Record<string, any>;

/** Same values as `ProductStatus` and `LegacyProductStatus` in types.ts. */
const STATUSES = ['available', 'made-to-order', 'sold-out', 'hidden', 'made_to_order', 'sold_out'];
/** Same values as `ShippingClass` in types.ts (the product "size class"). */
const SHIPPING_CLASSES = ['standard', 'large'];
/** Every field of a product (types.ts `Product`, and `size` and `addedOn`, which pages read). */
const FIELDS = [
  'slug', 'name', 'price', 'image', 'images', 'shortDescription', 'description', 'status', 'tags', 'includes', 'pieces',
  'personalisation', 'discountPercent', 'stock', 'leadTimeDays', 'shippingClass', 'size', 'addedOn',
];
/** Optional fields: `null` means the same as left out, as in `"stock": null`. The site copes with it. */
const OPTIONAL = [
  'images', 'includes', 'pieces', 'personalisation', 'discountPercent', 'stock', 'leadTimeDays', 'shippingClass', 'size',
  'addedOn', 'description',
];
const PERSONAL_FIELDS = ['id', 'label', 'type', 'options', 'maxLength'];
// Limits of an order line (LLD-05 §4 and §4a): 5 fields, a name of 40, a value of 60, 20 when unsaid.
const PERSONAL_MAX = 5;
const PERSONAL_ID_MAX = 40;
const PERSONAL_VALUE_MAX = 60;
// A jpg copied in by hand is not enough: only this step makes the .webp the pages serve.
const PHOTO_STEPS = 'put the original photo in image-masters/ under that name and run "npm run optimize"';
const THIN_FACET_MIN = 3;
const OVERLAP_MAX = 0.8;

const tagsOf = (p: RawProduct): string[] => (Array.isArray(p.tags) ? p.tags.filter((t) => typeof t === 'string') : []);
const slugsWithPrefix = (p: RawProduct, prefix: string): string[] =>
  tagsOf(p)
    .filter((t) => t.startsWith(prefix))
    .map((t) => t.slice(prefix.length));
const PREFIX_LIKE = /^\s*(type|occasion)\s*:/i;
const isHidden = (p: RawProduct) => p.status === 'hidden';
const isObject = (v: unknown): v is RawProduct => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isWhole = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const show = (v: unknown) => JSON.stringify(v) ?? 'undefined';
const withoutNulls = (p: RawProduct): RawProduct =>
  Object.fromEntries(Object.entries(p).filter(([key, v]) => v !== null || !OPTIONAL.includes(key)));

/** How many letters must change to turn `a` into `b`. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nextRow = [i];
    for (let j = 1; j <= b.length; j++) {
      nextRow.push(Math.min(row[j] + 1, nextRow[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = nextRow;
  }
  return row[b.length];
}

/** The known name a typing slip most likely meant; capitals, `-` and `_` are ignored. */
function nearest(word: string, known: string[]): string | undefined {
  const plain = (s: string) => s.toLowerCase().replace(/[-_\s]/g, '');
  const max = word.length <= 4 ? 1 : word.length <= 8 ? 2 : 3;
  let best: string | undefined;
  let bestDistance = max + 1;
  for (const k of known) {
    const d = distance(plain(word), plain(k));
    if (d < bestDistance) [best, bestDistance] = [k, d];
  }
  return best;
}

// A name about money that the shop does not know. It must stop: a warning would leave the piece at full price.
const MONEY_PART = /price|discount|mrp/i;
const MONEY_WORDS = ['offer', 'sale', 'percent', 'deal', 'cost', 'amount', 'rupees', 'rs'];
/** `salePrice`, `sale_price` and `MRP` are read as their words. "off" counts only at the end, as in `percentOff`. */
function aboutMoney(name: string): boolean {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return MONEY_PART.test(name) || words.at(-1) === 'off' || words.some((w) => MONEY_WORDS.includes(w));
}
/** Not a field, too far from one to be a typing slip, and about money. */
const unreadMoney = (name: string) => !FIELDS.includes(name) && !nearest(name, FIELDS) && aboutMoney(name);

const slugFrom = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, SLUG_MAX).replace(/^-+|-+$/g, '');

/** A day that exists, written YYYY-MM-DD. */
function isDay(v: unknown): boolean {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return false;
  const day = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === v;
}

/** What is wrong with `personalisation`, one sentence each. */
function personalisationProblems(fields: unknown): string[] {
  if (!Array.isArray(fields)) return ['must be a list of fields between [ and ]'];
  const out: string[] = [];
  if (fields.length > PERSONAL_MAX) out.push(`has ${fields.length} fields; keep at most ${PERSONAL_MAX}`);
  const ids = new Set<string>();
  fields.forEach((f, i) => {
    if (!isObject(f)) return void out.push(`field ${i + 1} must be written between { and }`);
    const idOk = typeof f.id === 'string' && SLUG_RE.test(f.id) && f.id.length <= PERSONAL_ID_MAX;
    if (!idOk) {
      out.push(`field ${i + 1} needs an "id" in small letters, numbers and hyphens (at most ${PERSONAL_ID_MAX}), such as "initials"`);
    } else if (ids.has(f.id)) out.push(`two fields use the id "${f.id}"; give each its own`);
    ids.add(f.id);
    const who = idOk ? `field "${f.id}"` : `field ${i + 1}`;
    for (const key of Object.keys(f)) {
      if (!PERSONAL_FIELDS.includes(key)) {
        out.push(`${who}: "${key}" is not a field name; use "id", "label", "type", "options" or "maxLength"`);
      }
    }
    if (!isText(f.label)) out.push(`${who} needs a "label", the question the customer reads, such as "Initials"`);
    if (f.type === 'choice') {
      const options: unknown[] = Array.isArray(f.options) ? f.options : [];
      if (options.length < 2 || !options.every(isText) || new Set(options).size !== options.length) {
        out.push(`${who} needs "options" with 2 or more different choices, such as ["Red", "Blue"]`);
      } else if (options.some((o) => (o as string).length > PERSONAL_VALUE_MAX)) {
        out.push(`${who}: each choice must be at most ${PERSONAL_VALUE_MAX} characters`);
      }
    } else if (f.type === 'text') {
      if (f.options !== undefined) out.push(`${who} is "text", so remove "options", or write "type": "choice"`);
      if (f.maxLength !== undefined && !isWhole(f.maxLength, 1, PERSONAL_VALUE_MAX)) {
        out.push(`${who}: "maxLength" must be a whole number from 1 to ${PERSONAL_VALUE_MAX} without quotes, or leave it out for 20`);
      }
    } else out.push(`${who}: "type" must be "text" or "choice"`);
  });
  return out;
}

export function validateProducts(
  products: RawProduct[],
  taxonomy: TaxonomyConfig,
  imageExists: (file: string) => boolean,
): ContentError[] {
  const errors: ContentError[] = [];
  const fileError = (slug: string, message: string) => errors.push({ slug, field: 'file', message, legacy: false });
  if (!Array.isArray(products)) {
    fileError('', 'products.json: the file must be a list: it starts with [ and ends with ], with one { ... } for each product');
    return errors;
  }
  products.forEach((p, i) => {
    if (!isObject(p)) fileError(`entry ${i + 1}`, `entry ${i + 1}: each product must be written between { and }, found ${show(p)}`);
  });
  const entries = products.flatMap((p, i) => (isObject(p) ? [{ p: withoutNulls(p), number: i + 1 }] : []));
  const typeSlugs = new Set(taxonomy.types.map((t) => t.slug));
  const occasionSlugs = new Set([...taxonomy.occasions.map((t) => t.slug), 'any']);
  const allSlugs = new Set(entries.map((e) => e.p.slug));
  const seen = new Map<string, unknown>();
  // The shortDescription is the description of the product's page, which must be there and be its own.
  const lines = new Map<string, Set<string>>();

  for (const { p, number } of entries) {
    const slug = typeof p.slug === 'string' && p.slug ? p.slug : '(no slug)';
    // Legacy = never tagged with the type:/occasion: scheme (only free tags or none), task C-1.
    // A malformed attempt (Type:rakhis, " type:rakhis", a string instead of a list) is NOT legacy.
    const tagsBroken = p.tags !== undefined && !Array.isArray(p.tags);
    const malformed = tagsOf(p).filter((t) => PREFIX_LIKE.test(t) && !/^(type|occasion):/.test(t));
    const legacy = !tagsBroken && malformed.length === 0 && !tagsOf(p).some((t) => t.startsWith('type:') || t.startsWith('occasion:'));
    const fail = (field: string, what: string, isLegacy = false) =>
      errors.push({ slug, field, message: `${who}: ${field}: ${what}`, legacy: isLegacy });
    const slugOk = SLUG_RE.test(slug) && slug.length <= SLUG_MAX;
    const who =
      slug === '(no slug)' ? `entry ${number}${isText(p.name) ? ` ("${p.name.trim()}")` : ''}` : slugOk ? slug : show(slug);

    if (slug === '(no slug)') {
      fail('slug', 'missing; write a short web name in small letters, numbers and hyphens, such as "blue-flower-rakhi"');
    } else {
      if (!slugOk) {
        const fixed = slugFrom(slug);
        fail('slug', `must be small letters, numbers and hyphens, at most ${SLUG_MAX} characters${fixed ? `; write "${fixed}"` : ''}`);
      }
      if (seen.has(slug)) fail('slug', `two products use it (${show(seen.get(slug))} and ${show(p.name)}); give the newer one a different slug, or delete it only if it is the same piece pasted twice`);
      else seen.set(slug, p.name);
    }

    for (const key of Object.keys(p)) {
      if (unreadMoney(key)) {
        fail(
          key,
          `is not a field name, so the shop would ignore it. The shop reads "price" (the full price in rupees, such as 149) and "discountPercent" (10 means 10% off). Write one of these and remove "${key}"`,
        );
        continue;
      }
      const meant = FIELDS.includes(key) ? undefined : nearest(key, FIELDS);
      if (!meant) continue;
      // Renaming onto a field that exists would leave it written twice, and one of the two would go.
      fail(
        key,
        p[meant] !== undefined
          ? `is not a field name, and "${meant}" is already there; check which field you meant before changing it`
          : `is not a field name; did you mean "${meant}"?`,
      );
    }

    if (!isText(p.name)) fail('name', 'missing; write the name customers will read, in quotes');
    for (const field of ['shortDescription', 'description']) {
      if (p[field] !== undefined && typeof p[field] !== 'string') fail(field, 'must be text in quotes');
    }
    if (!isHidden(p) && (p.shortDescription === undefined || typeof p.shortDescription === 'string')) {
      const line = (p.shortDescription ?? '').replace(/\s+/g, ' ').trim();
      // A slip in the field's name already has its own message.
      const misspelt = () => Object.keys(p).some((k) => !FIELDS.includes(k) && nearest(k, FIELDS) === 'shortDescription');
      if (!line) {
        if (!misspelt()) fail('shortDescription', 'empty; the product page and search results need it. Write one short line about this product, in quotes, different from every other product');
      // A set, so that a product pasted twice is reported once, for its slug.
      } else lines.set(line, (lines.get(line) ?? new Set()).add(who));
    }
    // 0 is refused: the site would quietly mark the piece sold out. Use null while the price is not set.
    if (p.price !== null && !(Number.isSafeInteger(p.price) && p.price > 0)) {
      const found = p.price === undefined ? 'missing; it' : JSON.stringify(p.price);
      fail('price', `${found} must be a whole number of rupees above 0, such as 149, or null when the price is not set yet`);
    }
    // Same rule as src/lib/pricing.ts, which refuses to sell a product that breaks it.
    const off = p.discountPercent;
    if (off !== undefined && off !== null && !(Number.isSafeInteger(off) && off >= 0 && off <= 99)) {
      fail('discountPercent', `${JSON.stringify(off)} must be a whole number from 1 to 99, such as 10, without quotes or a % sign; for no discount write 0 or leave it out`);
    }
    if (!STATUSES.includes(p.status)) {
      const found = p.status === undefined || p.status === null ? 'missing' : `${show(p.status)} is not a known status`;
      fail('status', `${found}; write "available", "made-to-order", "sold-out" or "hidden"`);
    }
    const { stock, leadTimeDays, pieces, addedOn } = p;
    if (stock !== undefined && stock !== null && !isWhole(stock, 0)) {
      fail('stock', `${show(stock)} must be a whole number without quotes, such as 5, or null when you do not count it`);
    }
    if (leadTimeDays !== undefined && !isWhole(leadTimeDays, 1, 365)) {
      fail('leadTimeDays', `${show(leadTimeDays)} must be a whole number of days from 1 to 365, such as 7, without quotes; or leave it out`);
    }
    if (pieces !== undefined && !isWhole(pieces, 1)) {
      fail('pieces', `${show(pieces)} must be a whole number of 1 or more without quotes, such as 2; for a single piece leave it out`);
    }
    if (addedOn !== undefined && !isDay(addedOn)) {
      fail('addedOn', `${show(addedOn)} must be a real date written year-month-day in quotes, such as "2026-12-01"`);
    }
    if (p.personalisation !== undefined) {
      for (const what of personalisationProblems(p.personalisation)) fail('personalisation', what);
    }
    if (p.shippingClass !== undefined && !SHIPPING_CLASSES.includes(p.shippingClass)) {
      fail('shippingClass', `${show(p.shippingClass)} is not one of ${SHIPPING_CLASSES.join(', ')}`);
    }

    const checkImage = (field: string, f: unknown) => {
      if (typeof f !== 'string' || !f) fail(field, 'needs a file name in quotes, such as "blue-rakhi.jpg"');
      else if (f === '.' || f === '..' || /[\\/]/.test(f)) fail(field, `"${f}" must be a plain file name, without any folder`);
      else if (!imageExists(f)) {
        const close = [f.trim(), f.trim().toLowerCase()].find((n) => n !== f && imageExists(n));
        // `npm run optimize` writes <name>.jpg and <name>.webp, so other names need changing too.
        const written = /\.(jpg|webp)$/.test(f) ? '' : `, then write "${f.replace(/\.[^.]+$/, '')}.jpg" here`;
        const fix = close ? `write "${close}"` : `${PHOTO_STEPS}${written}`;
        fail(field, `file "${f}" not found in public/images/products/ (names are case-sensitive); ${fix}`);
      } else {
        // The pages serve the .webp first, named as Gallery.astro and products.ts name it.
        const webp = f.replace(/\.(jpe?g|png)$/i, '.webp');
        if (!imageExists(webp)) {
          fail(field, `"${webp}" is missing beside "${f}", so the site would show a broken picture; ${PHOTO_STEPS}`);
        }
      }
    };
    checkImage('image', p.image);
    if (p.size !== undefined && (typeof p.size !== 'string' || !p.size.trim())) fail('size', 'must be text in quotes, such as "4 cm wide"');
    if (p.images !== undefined) {
      if (!Array.isArray(p.images)) fail('images', 'must be a list of file names, such as ["side.jpg", "back.jpg"]');
      else for (const f of p.images) checkImage('images', f);
    }

    if (tagsBroken) fail('tags', 'must be a list of tags, such as ["type:rakhis"]');
    for (const t of malformed) {
      const fixed = t.trim().replace(/\s*:\s*/, ':').toLowerCase();
      fail('tags', `"${t}" is not a valid tag; did you mean "${fixed}"?`);
    }

    for (const t of Array.isArray(p.tags) ? p.tags : []) {
      if (typeof t !== 'string') fail('tags', `${show(t)} is not text; write each tag in quotes, such as "type:rakhis"`);
    }

    const suggest = (prefix: string, word: string, known: Set<string>) => {
      const meant = nearest(word, [...known]);
      return meant ? `; did you mean "${prefix}${meant}"?` : `; use one of ${[...known].map((k) => `"${prefix}${k}"`).join(', ')}`;
    };
    const types = slugsWithPrefix(p, 'type:');
    if (types.length === 0) fail('tags', `needs at least one type: tag; add the one that fits: ${[...typeSlugs].map((t) => `"type:${t}"`).join(', ')}`, legacy);
    for (const t of types) if (!typeSlugs.has(t)) fail('tags', `unknown type "type:${t}"${suggest('type:', t, typeSlugs)}`);
    for (const o of slugsWithPrefix(p, 'occasion:')) {
      if (!occasionSlugs.has(o)) fail('tags', `unknown occasion "occasion:${o}"${suggest('occasion:', o, occasionSlugs)}`);
    }

    if (p.includes !== undefined) {
      if (!Array.isArray(p.includes)) fail('includes', 'must be a list of slugs, such as ["first-piece", "second-piece"]');
      else {
        const once = new Set<unknown>();
        for (const inc of p.includes) {
          if (typeof inc !== 'string') {
            fail('includes', `${show(inc)} is not a slug; write only the slug in quotes, such as "blue-rakhi"`);
            continue;
          }
          if (once.has(inc)) fail('includes', `"${inc}" is listed twice; list it once`);
          once.add(inc);
          if (inc === p.slug) fail('includes', `a product cannot include itself; remove "${inc}" from the list`);
          else if (!allSlugs.has(inc)) {
            const meant = nearest(inc, [...allSlugs].filter((s) => typeof s === 'string' && s !== p.slug));
            const fix = meant ? `did you mean "${meant}"? Check that it is the piece you want` : 'check the spelling against the "slug" of the piece';
            fail('includes', `"${inc}" is not a product; ${fix}`);
          }
        }
      }
    }
  }

  for (const [line, products] of lines) {
    const who = [...products];
    if (who.length < 2) continue;
    errors.push({ slug: who[0], field: 'shortDescription', message: `${who.join(', ')}: shortDescription: they all have the same line, ${show(line)}, but each product page needs its own. Write a different line for each one`, legacy: false });
  }

  // Cycles: A includes B includes A (DFS; each cycle reported once, on the product that starts it).
  const graph = new Map<string, string[]>();
  for (const { p } of entries) if (Array.isArray(p.includes)) graph.set(p.slug, p.includes.filter((i: unknown) => typeof i === 'string' && i !== p.slug));
  const state = new Map<string, 1 | 2>();
  const visit = (node: string, path: string[]) => {
    state.set(node, 1);
    for (const next of graph.get(node) ?? []) {
      if (state.get(next) === 1) {
        const loop = [...path.slice(path.indexOf(next)), next].join(' -> ');
        errors.push({ slug: next, field: 'includes', message: `${next}: includes: cycle ${loop}; a set cannot contain itself, so take one of these out of "includes"`, legacy: false });
      } else if (!state.has(next) && graph.has(next)) visit(next, [...path, next]);
    }
    state.set(node, 2);
  };
  for (const node of graph.keys()) if (!state.has(node)) visit(node, [node]);
  return errors;
}

export function auditProducts(products: RawProduct[], taxonomy: TaxonomyConfig): AuditWarning[] {
  const warnings: AuditWarning[] = [];
  const entries = Array.isArray(products) ? products.filter(isObject).map(withoutNulls) : [];
  const visible = entries.filter((p) => !isHidden(p));
  const bySlug = new Map(entries.map((p) => [p.slug, p]));
  // Why a piece cannot be bought, or undefined. Status is read as pricing.ts reads it.
  const unsellable = (p: RawProduct) => {
    const status = String(p.status ?? '').trim().toLowerCase().replace(/-/g, '_');
    if (status === 'hidden') return 'hidden';
    if (status === 'sold_out') return 'sold out';
    return p.price === null ? 'without a price' : undefined;
  };

  for (const p of entries) {
    const warn = (rule: AuditWarning['rule'], field: string, what: string) =>
      warnings.push({ rule, slug: p.slug, message: `${p.slug}: ${field}: ${what}` });
    if (typeof p.name === 'string' && p.name.trim() && p.name !== p.name.trim()) {
      warn('name-space', 'name', `${show(p.name)} has a space at the start or end; write ${show(p.name.trim())}`);
    }
    for (const key of Object.keys(p)) {
      if (!FIELDS.includes(key) && !nearest(key, FIELDS) && !aboutMoney(key)) {
        warn('unknown-field', key, 'the shop does not read this field, so it changes nothing; remove it');
      }
    }
    if (p.description === undefined || (typeof p.description === 'string' && !p.description.trim())) {
      warn('missing-text', 'description', 'empty, so the page shows no text there; write one or two sentences');
    }
    if (Array.isArray(p.includes) && p.includes.length > 0) {
      const parts = p.includes.map((s: string) => bySlug.get(s));
      if (!unsellable(p)) {
        for (const part of parts) {
          const why = part && unsellable(part);
          if (why) {
            warn('combo-unavailable', 'includes', `"${part!.slug}" is ${why}, but customers still see "${p.slug}" on sale; mark the set "sold-out"; take the piece out of "includes" only if the set is now sold without it, and check the price`);
          }
        }
      }
      if (parts.every(Boolean)) {
        const sum = parts.reduce((n: number, part: RawProduct) => n + (isWhole(part.pieces, 1) ? part.pieces : 1), 0);
        // Only below: a set of two identical pieces lists one slug and rightly says more.
        const said = p.pieces ?? 1;
        if (isWhole(said, 1) && said < sum) {
          warn('combo-pieces', 'pieces', `the set includes at least ${sum} pieces but says ${said}; write "pieces": ${sum}, or more if it has two of one piece`);
        }
      }
    }
    if (isHidden(p)) warnings.push({ rule: 'hidden', slug: p.slug, message: `${p.slug} is hidden` });
    const occasions = slugsWithPrefix(p, 'occasion:');
    if (occasions.length === 0) {
      warnings.push({ rule: 'no-occasion', slug: p.slug, message: `${p.slug} has no occasion tag and no occasion:any, so it won't appear under any occasion filter` });
    }
    // Primary type page is the only listing: one type and no occasion tag. occasion:any counts
    // as a listing (LLD-03 section 3: those pieces appear under every occasion page).
    if (slugsWithPrefix(p, 'type:').length === 1 && occasions.length === 0 && !isHidden(p)) {
      warnings.push({ rule: 'only-listing', slug: p.slug, message: `${p.slug} is listed only on its primary type page` });
    }
  }

  const facets = [
    ...taxonomy.types.map((t) => `type:${t.slug}`),
    ...taxonomy.occasions.map((o) => `occasion:${o.slug}`),
  ];
  const members = new Map<string, Set<string>>();
  for (const f of facets) members.set(f, new Set(visible.filter((p) => tagsOf(p).includes(f)).map((p) => p.slug)));

  for (const f of facets) {
    const n = members.get(f)!.size;
    if (n < THIN_FACET_MIN) warnings.push({ rule: 'thin-facet', facet: f, message: `${f} has ${n} visible product(s); fewer than ${THIN_FACET_MIN}` });
  }
  for (let i = 0; i < facets.length; i++) {
    for (let j = i + 1; j < facets.length; j++) {
      const a = members.get(facets[i])!;
      const b = members.get(facets[j])!;
      const shared = [...a].filter((s) => b.has(s)).length;
      const union = a.size + b.size - shared;
      if (union === 0) continue;
      if (shared / union > OVERLAP_MAX) {
        warnings.push({
          rule: 'overlap',
          facets: [facets[i], facets[j]],
          message: `${facets[i]} and ${facets[j]} overlap ${Math.round((shared / union) * 100)}%`,
        });
      }
    }
  }
  return warnings;
}
