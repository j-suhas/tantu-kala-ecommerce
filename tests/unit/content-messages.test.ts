// CONTENT-FW: every mistake a non-technical person can make in products.json gets a message that
// names the product, says what is wrong and says what to write instead.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { taxonomy } from '../../src/config/taxonomy.mjs';
import { auditProducts, validateProducts } from '../../src/lib/content';
import { findJsonProblem } from '../../src/lib/content-json';

const minimal = (over: Record<string, unknown> = {}): any => ({
  slug: 'a-thing',
  name: 'A thing',
  price: 100,
  image: 'a-thing.jpg',
  status: 'available',
  tags: ['type:rakhis'],
  shortDescription: 'Short.',
  description: 'Long.',
  ...over,
});
const errors = (products: any, exists: (f: string) => boolean = () => true) =>
  validateProducts(products, taxonomy, exists).map((e) => e.message);
const one = (over: Record<string, unknown>) => errors([minimal(over)]);
const warnings = (products: any[], rule: string) =>
  auditProducts(products, taxonomy)
    .filter((w) => w.rule === rule)
    .map((w) => w.message);

describe('the file as a whole', () => {
  test('it must be a list of products', () => {
    expect(errors({})).toEqual(['products.json: the file must be a list: it starts with [ and ends with ], with one { ... } for each product']);
  });
  test('an entry that is not a product', () => {
    expect(errors([minimal(), null, 'x'])).toEqual([
      'entry 2: each product must be written between { and }, found null',
      'entry 3: each product must be written between { and }, found "x"',
    ]);
    expect(() => auditProducts([null as any, minimal()], taxonomy)).not.toThrow();
  });
});

describe('unknown field names', () => {
  test('a slip in a known name stops the check and names the nearest one', () => {
    expect(one({ shortDescripton: 'x' })).toEqual(['a-thing: shortDescripton: is not a field name; did you mean "shortDescription"?']);
    expect(one({ discount_percent: 10 })).toEqual(['a-thing: discount_percent: is not a field name; did you mean "discountPercent"?']);
    expect(one({ Stock: 1 })).toEqual(['a-thing: Stock: is not a field name; did you mean "stock"?']);
  });
  test('a name near nothing is a warning', () => {
    expect(one({ colour: 'red' })).toEqual([]);
    expect(warnings([minimal({ colour: 'red' })], 'unknown-field')).toEqual(['a-thing: colour: the shop does not read this field, so it changes nothing; remove it']);
  });
});

describe('names, slugs and pictures', () => {
  test('a name with a space at the start or end is a warning', () => {
    expect(one({ name: 'A thing ' })).toEqual([]);
    expect(warnings([minimal({ name: ' A thing ' })], 'name-space')).toEqual(['a-thing: name: " A thing " has a space at the start or end; write "A thing"']);
  });
  test('a missing name, and a piece with no slug', () => {
    expect(one({ name: ' ' })).toEqual(['a-thing: name: missing; write the name customers will read, in quotes']);
    expect(one({ slug: undefined })).toEqual(['entry 1 ("A thing"): slug: missing; write a short web name in small letters, numbers and hyphens, such as "blue-flower-rakhi"']);
  });
  test('a slug with capitals or spaces suggests the fixed one', () => {
    expect(one({ slug: ' Blue Rakhi ' })).toEqual(['" Blue Rakhi ": slug: must be small letters, numbers and hyphens, at most 60 characters; write "blue-rakhi"']);
  });
  test('two pieces with one slug', () => {
    expect(errors([minimal(), minimal({ name: 'Other' })])).toEqual(['a-thing: slug: two products use it ("A thing" and "Other"); give one of them a different slug']);
  });
  test('a picture that is not there', () => {
    const exists = (f: string) => f === 'a-thing.jpg';
    const at = (image: string) => errors([minimal({ image })], exists);
    expect(at('b.jpg')).toEqual(['a-thing: image: file "b.jpg" not found in public/images/products/ (names are case-sensitive); add the file there, or write the name of one that is there']);
    expect(at('A-Thing.JPG')).toEqual(['a-thing: image: file "A-Thing.JPG" not found in public/images/products/ (names are case-sensitive); write "a-thing.jpg"']);
    expect(at(' a-thing.jpg')).toEqual(['a-thing: image: file " a-thing.jpg" not found in public/images/products/ (names are case-sensitive); write "a-thing.jpg"']);
  });
  test('descriptions: not text is an error, left out is a warning', () => {
    expect(one({ description: ['x'] })).toEqual(['a-thing: description: must be text in quotes']);
    const p = minimal({ shortDescription: ' ' });
    expect(errors([p])).toEqual([]);
    expect(warnings([p], 'missing-text')).toEqual(['a-thing: shortDescription: empty, so the page shows no text there; write one or two sentences']);
  });
});

describe('status, tags, stock, lead time, pieces, date', () => {
  test('status', () => {
    expect(one({ status: 'soldout' })).toEqual(['a-thing: status: "soldout" is not a known status; write "available", "made-to-order", "sold-out" or "hidden"']);
  });
  test('tags', () => {
    expect(one({ tags: ['type:rakhi'] })).toEqual(['a-thing: tags: unknown type "type:rakhi"; did you mean "type:rakhis"?']);
    expect(one({ tags: ['type:rakhis', 'occasion:diwalli'] })).toEqual(['a-thing: tags: unknown occasion "occasion:diwalli"; did you mean "occasion:diwali"?']);
    expect(one({ tags: ['type:rakhis', 5] })).toEqual(['a-thing: tags: 5 is not text; write each tag in quotes, such as "type:rakhis"']);
  });
  test('stock', () => {
    for (const stock of [null, 0, 12]) expect(one({ stock })).toEqual([]);
    expect(one({ stock: '5' })).toEqual(['a-thing: stock: "5" must be a whole number without quotes, such as 5, or null when you do not count it']);
    expect(one({ stock: -1 })).toHaveLength(1);
    expect(one({ stock: 1.5 })).toHaveLength(1);
  });
  test('leadTimeDays', () => {
    expect(one({ leadTimeDays: 7 })).toEqual([]);
    expect(one({ leadTimeDays: '1 week' })).toEqual(['a-thing: leadTimeDays: "1 week" must be a whole number of days from 1 to 365, such as 7, without quotes; or leave it out']);
    expect(one({ leadTimeDays: 0 })).toHaveLength(1);
  });
  test('pieces', () => {
    expect(one({ pieces: 2 })).toEqual([]);
    for (const pieces of ['2', 0, 1.5]) expect(one({ pieces }), String(pieces)).toHaveLength(1);
    expect(one({ pieces: '2' })).toEqual(['a-thing: pieces: "2" must be a whole number of 1 or more without quotes, such as 2; for a single piece leave it out']);
  });
  test('addedOn', () => {
    expect(one({ addedOn: '2026-12-01' })).toEqual([]);
    for (const addedOn of ['1-12-2026', '2026-02-30', 20261201]) expect(one({ addedOn })).toHaveLength(1);
    expect(one({ addedOn: '1/12/2026' })).toEqual(['a-thing: addedOn: "1/12/2026" must be a real date written year-month-day in quotes, such as "2026-12-01"']);
  });
  test('discountPercent is still checked once', () => {
    expect(one({ discountPercent: '20%' })).toHaveLength(1);
  });
});

describe('includes and combos', () => {
  const combo = (over: Record<string, unknown> = {}) => minimal({ slug: 'diwali-set', includes: ['a-thing'], ...over });
  test('a piece that does not exist', () => {
    expect(errors([minimal(), combo({ includes: ['abc'] })])).toEqual(['diwali-set: includes: "abc" is not a product; check the spelling against the "slug" of the piece']);
    expect(errors([minimal(), combo({ includes: ['a-thin'] })])).toEqual(['diwali-set: includes: "a-thin" is not a product; did you mean "a-thing"?']);
  });
  test('other slips', () => {
    expect(errors([combo({ includes: 'a-thing' }), minimal()])).toEqual(['diwali-set: includes: must be a list of slugs, such as ["first-piece", "second-piece"]']);
    expect(errors([minimal(), combo({ includes: ['a-thing', 'a-thing'] })])).toEqual(['diwali-set: includes: "a-thing" is listed twice; list it once']);
    expect(errors([combo({ includes: ['diwali-set'] })])).toEqual(['diwali-set: includes: a product cannot include itself; remove "diwali-set" from the list']);
  });
  test('a hidden or sold-out piece warns what the customer sees', () => {
    for (const [over, state] of [[{ status: 'hidden' }, 'hidden'], [{ status: 'sold_out' }, 'sold out'], [{ price: null }, 'without a price']] as const) {
      expect(warnings([minimal(over), combo()], 'combo-unavailable')).toEqual([
        `diwali-set: includes: "a-thing" is ${state}, but customers still see "diwali-set" on sale; mark the set "sold-out" or take the piece out of "includes"`,
      ]);
    }
    expect(warnings([minimal({ status: 'hidden' }), combo({ status: 'sold-out' })], 'combo-unavailable')).toEqual([]);
    expect(warnings([minimal(), combo()], 'combo-unavailable')).toEqual([]);
  });
  test('pieces of a combo differs from the sum of what it includes', () => {
    const two = minimal({ pieces: 2 });
    const other = minimal({ slug: 'b-thing' });
    const set = combo({ includes: ['a-thing', 'b-thing'] });
    expect(warnings([two, other, set], 'combo-pieces')).toEqual(['diwali-set: pieces: the set includes at least 3 pieces but says 1; write "pieces": 3, or more if it has two of one piece']);
    expect(warnings([two, other, { ...set, pieces: 3 }], 'combo-pieces')).toEqual([]);
  });
});

describe('older messages also say what to write', () => {
  test('tags, pictures and a loop of sets', () => {
    expect(one({ tags: 'type:rakhis' })).toContain('a-thing: tags: must be a list of tags, such as ["type:rakhis"]');
    expect(one({ image: '' })).toEqual(['a-thing: image: needs a file name in quotes, such as "blue-rakhi.jpg"']);
    expect(one({ image: 'a/b.jpg' })).toEqual(['a-thing: image: "a/b.jpg" must be a plain file name, without any folder']);
    expect(one({ images: 'b.jpg' })).toEqual(['a-thing: images: must be a list of file names, such as ["side.jpg", "back.jpg"]']);
    const loop = [minimal({ slug: 'a', includes: ['b'] }), minimal({ slug: 'b', includes: ['a'] })];
    expect(errors(loop)).toEqual(['a: includes: cycle a -> b -> a; a set cannot contain itself, so take one of these out of "includes"']);
  });
});

describe('personalisation', () => {
  const text = { id: 'initials', label: 'Initials', type: 'text', maxLength: 3 };
  const choice = { id: 'colour', label: 'Thread colour', type: 'choice', options: ['Red', 'Blue'] };
  const p = (...fields: unknown[]) => one({ personalisation: fields });
  test('good fields pass, and a text without maxLength too', () => {
    expect(p(text, choice)).toEqual([]);
    expect(p({ id: 'name', label: 'Name', type: 'text' })).toEqual([]);
    expect(p({ ...text, maxLength: 60 })).toEqual([]);
  });
  test('must be a list of at most 5 fields', () => {
    expect(one({ personalisation: text })).toEqual(['a-thing: personalisation: must be a list of fields between [ and ]']);
    expect(p('initials')).toEqual(['a-thing: personalisation: field 1 must be written between { and }']);
    expect(p(...[1, 2, 3, 4, 5, 6].map((n) => ({ ...text, id: `f${n}` })))).toEqual(['a-thing: personalisation: has 6 fields; keep at most 5']);
  });
  test('ids and labels', () => {
    expect(p({ ...text, id: undefined })).toEqual(['a-thing: personalisation: field 1 needs an "id" in small letters, numbers and hyphens (at most 40), such as "initials"']);
    expect(p({ ...text, id: 'My Name' })).toHaveLength(1);
    expect(p(text, text)).toEqual(['a-thing: personalisation: two fields use the id "initials"; give each its own']);
    expect(p({ ...text, label: '' })).toEqual(['a-thing: personalisation: field "initials" needs a "label", the question the customer reads, such as "Initials"']);
  });
  test('type', () => {
    expect(p({ ...text, type: 'Text' })).toEqual(['a-thing: personalisation: field "initials": "type" must be "text" or "choice"']);
  });
  test('choices', () => {
    const need = 'a-thing: personalisation: field "colour" needs "options" with 2 or more different choices, such as ["Red", "Blue"]';
    for (const options of [undefined, ['Red'], ['Red', 'Red'], ['Red', ''], 'Red, Blue']) expect(p({ ...choice, options })).toEqual([need]);
    expect(p({ ...choice, options: ['Red', 'x'.repeat(61)] })).toEqual(['a-thing: personalisation: field "colour": each choice must be at most 60 characters']);
  });
  test('text length', () => {
    for (const maxLength of [0, 61, '3', null]) expect(p({ ...text, maxLength })).toHaveLength(1);
    expect(p({ ...text, maxLength: 100 })).toEqual(['a-thing: personalisation: field "initials": "maxLength" must be a whole number from 1 to 60 without quotes, or leave it out for 20']);
    expect(p({ ...text, options: ['a', 'b'] })).toEqual(['a-thing: personalisation: field "initials" is "text", so remove "options", or write "type": "choice"']);
  });
  test('slips in the names inside a field', () => {
    expect(p({ ...text, maxlength: 3 })).toEqual(['a-thing: personalisation: field "initials": "maxlength" is not a field name; use "id", "label", "type", "options" or "maxLength"']);
  });
});

describe('broken JSON: line, product and a plain hint', () => {
  const file = (second: string) => `[\n  { "slug": "first", "price": 1 },\n  {\n    "slug": "blue-rakhi",\n    ${second}\n  }\n]\n`;
  const at = (second: string) => findJsonProblem(file(second));
  const near = 'products.json, line 5, in product "blue-rakhi": ';

  test('a good file has no problem', () => {
    expect(findJsonProblem(file('"price": 100'))).toBeNull();
    expect(findJsonProblem(readFileSync('src/data/products.json', 'utf8'))).toBeNull();
    expect(findJsonProblem('[{"a":"q\\"\\u00e9\\n","b":-1.5e+3,"c":[true,false,null,{}]}]')).toBeNull();
  });
  test.each([
    ['"discountPercent": 20%', 'write only the number, without quotes, % or ₹'],
    ['"price": ₹149', 'write only the number, without quotes, % or ₹'],
    ['"price": 1,000', 'a number is written without commas: 1000, not 1,000'],
    ['"status": available', 'text needs straight double quotes around it: "available"'],
    ['"status": \u201cavailable\u201d', 'curly quotes (\u201c \u201d) do not work; type straight quotes (")'],
    ['"status": "available\u201d', 'curly quotes (\u201c \u201d) do not work; type straight quotes (")'],
    ["\"status\": 'available'", 'use double quotes ("), not single quotes'],
    ['status: "available"', 'put straight double quotes around the field name: "status"'],
    ['"status": "available', 'a closing double quote (") is missing on this line'],
    ['"price": 100,', 'remove the comma after the last entry, before }'],
    ['"tags": ["a",]', 'remove the comma after the last entry, before ]'],
    ['"price": 100 // old', 'notes and comments are not allowed in this file; remove it'],
    ['"size": "4" wide"', 'a comma is missing, or there is a " inside the text (write it as \\")'],
    ['"price" 100', 'a colon (:) is missing after "price"'],
    ['"price": ,', 'a value is missing'],
    ['"price": 1, "price": 2', '"price" is written twice; keep one'],
  ])('%s', (second, hint) => {
    expect(at(second)).toBe(near + hint);
  });
  test('a missing comma points at the line that needs it', () => {
    expect(findJsonProblem(file('"price": 100\n    "status": "available"'))).toBe(near + 'a comma is missing at the end of this line');
    expect(findJsonProblem('[\n  { "slug": "a" }\n  { "slug": "b" }\n]')).toBe('products.json, line 2, in product "a": a comma is missing at the end of this line');
  });
  test('a product is named even when the mistake comes before its slug', () => {
    expect(findJsonProblem('[\n {\n  "price": 20%,\n  "slug": "late"\n }\n]')).toContain('line 3, in product "late": ');
  });
  test('a file that stops early, or has text after the list', () => {
    expect(findJsonProblem('[\n  { "slug": "a" }\n')).toBe('products.json, line 2: the file ends too early; a } or ] is missing at the end');
    expect(findJsonProblem('[] ]')).toBe('products.json, line 1: there is extra text after the end of the list; remove it');
  });
  test('it agrees with JSON.parse on the real file with any one character removed or doubled', () => {
    const good = JSON.stringify([minimal({ n: -1.5, ok: true, no: null })], null, 2);
    for (let i = 0; i < good.length; i++) {
      for (const bad of [good.slice(0, i) + good.slice(i + 1), good.slice(0, i) + good[i] + good.slice(i)]) {
        let parses = true;
        try { JSON.parse(bad); } catch { parses = false; }
        const found = findJsonProblem(bad);
        if (!parses) expect(found, bad).not.toBeNull();
        else if (found) expect(found, bad).toContain('twice');
      }
    }
  });
});

describe('the current catalogue', () => {
  test('passes unchanged', () => {
    const real = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
    expect(errors(real)).toEqual([]);
  });
});

describe('fix round 1: optional fields written as null', () => {
  test.each(['images', 'includes', 'pieces', 'personalisation', 'leadTimeDays', 'shippingClass', 'size', 'addedOn', 'description', 'stock', 'discountPercent'])(
    '%s: null is the same as left out',
    (field) => {
      expect(one({ [field]: null })).toEqual([]);
    },
  );
  test('required fields still stop', () => {
    for (const field of ['slug', 'name', 'image', 'status', 'tags', 'shortDescription']) {
      expect(one({ [field]: null }).length, field).toBeGreaterThan(0);
    }
    expect(warnings([minimal({ description: null })], 'missing-text')).toHaveLength(1);
  });
});

describe('fix round 1: clearer wording', () => {
  test('an unknown tag with no near name lists the allowed ones', () => {
    expect(one({ tags: ['type:rakhis', 'type:toys'] })).toEqual([
      'a-thing: tags: unknown type "type:toys"; use one of "type:rakhis", "type:jewellery", "type:home-decor", "type:car-decor", "type:office-decor", "type:gifts-combos"',
    ]);
    expect(one({ tags: ['type:rakhis', 'occasion:eid'] })).toEqual([
      'a-thing: tags: unknown occasion "occasion:eid"; use one of "occasion:raksha-bandhan", "occasion:ganesh-chaturthi", "occasion:navratri", "occasion:diwali", "occasion:any"',
    ]);
  });
  test('a missing status', () => {
    const need = 'a-thing: status: missing; write "available", "made-to-order", "sold-out" or "hidden"';
    expect(one({ status: undefined })).toEqual([need]);
    expect(one({ status: null })).toEqual([need]);
  });
  test('objects are never printed as [object Object]', () => {
    const found = [
      ...errors([minimal(), minimal({ slug: 'set', includes: [{ slug: 'a-thing' }, { slug: 'a-thing' }] })]),
      ...one({ status: {} }),
      ...one({ shippingClass: {} }),
    ];
    expect(found.join('\n')).not.toContain('[object');
    expect(found[0]).toBe('set: includes: {"slug":"a-thing"} is not a slug; write only the slug in quotes, such as "blue-rakhi"');
  });
  test('a set of two identical pieces is not told to say 1', () => {
    const set = minimal({ slug: 'pair', includes: ['a-thing'], pieces: 2 });
    expect(warnings([minimal(), set], 'combo-pieces')).toEqual([]);
    expect(warnings([minimal(), { ...set, pieces: undefined }], 'combo-pieces')).toEqual([]);
  });
  test('every known field is accepted', () => {
    const full = minimal({
      images: ['a-thing.jpg'], includes: [], pieces: 1, personalisation: [], discountPercent: 10, stock: 1,
      leadTimeDays: 3, shippingClass: 'standard', size: '4 cm wide', addedOn: '2026-12-01',
    });
    expect(errors([full])).toEqual([]);
    expect(warnings([full], 'unknown-field')).toEqual([]);
  });
});

describe('fix round 1: broken brackets and invisible slips', () => {
  const found = (lines: string[], end = '\n') => findJsonProblem(lines.join(end));
  const at = (line: number, who: string, cause: string) => `products.json, line ${line}${who}: ${cause}`;
  const inA = ', in product "a"';

  test('a missing ] is named', () => {
    expect(found(['[{"slug":"a","tags":["type:rakhis"}]'])).toBe(at(1, inA, 'a ] is missing before this }'));
    expect(found(['[', '{"slug":"a",', '"tags":["type:rakhis",', '"name":"A"}', ']'])).toBe(at(4, inA, 'a ] is missing before "name"'));
    expect(found(['[', '{"slug":"a","tags":["x",', '}]'])).toBe(at(3, inA, 'a ] is missing before this }'));
  });
  test('a missing } is named', () => {
    expect(found(['[{"slug":"a","x":{"y":1]}]'])).toBe(at(1, inA, 'a } is missing before this ]'));
  });
  test('a product pasted without its {', () => {
    expect(found(['[', '{"slug":"a"},', '"slug":"b",', '"name":"B"}', ']'])).toBe(at(3, ', in product "b"', 'a { is missing before "slug"'));
    expect(found(['[', '"slug":"a"}', ']'])).toBe(at(2, inA, 'a { is missing before "slug"'));
    expect(found(['[{"slug":"a","personalisation":[', '"id":"x"}]}]'])).toBe(at(2, inA, 'a { is missing before "id"'));
  });
  test('the }, between two products deleted, before and after adding the comma', () => {
    const cause = 'a } (and a comma) is missing before this {';
    expect(found(['[', '{', '"slug":"a"', '{', '"slug":"b"', '}', ']'])).toBe(at(4, inA, cause));
    expect(found(['[', '{', '"slug":"a",', '{', '"slug":"b"', '}', ']'])).toBe(at(4, inA, cause));
  });
  test('commas', () => {
    expect(found(['[{"slug":"a"},,{"slug":"b"}]'])).toBe(at(1, inA, 'there are two commas in a row; remove one'));
    expect(found(['[,{"slug":"a"}]'])).toBe(at(1, '', 'there is a comma with nothing before it; remove it'));
    expect(found(['[', '{"slug":"a","price":1,,"stock":1}', ']'])).toBe(at(2, inA, 'there are two commas in a row; remove one'));
  });
  test('a number that starts with 0', () => {
    expect(found(['[{"slug":"a","price":0149}]'])).toBe(at(1, inA, 'a number cannot start with 0; write it without the 0 in front'));
  });
  test('an empty file', () => {
    for (const text of ['', ' \n ']) expect(findJsonProblem(text)).toBe('products.json, line 1: the file is empty');
  });
  test.each(['"price":\u00a0149', '"price":149\u00a0', '"price":\u202f149', '\u00a0"price":149', '"price"\u200b:149'])(
    'an invisible space: %j',
    (line) => {
      expect(found(['[{"slug":"a",', line, '}]'])).toBe(at(2, inA, 'there is an invisible space here; delete it, and type a normal space if one is needed'));
    },
  );
  test('byte order mark, tab, backslash', () => {
    expect(found(['\ufeff[]'])).toBe(at(1, '', 'the file starts with an invisible mark; save it as "UTF-8", not "UTF-8 with BOM"'));
    expect(found(['[{"slug":"a",', '"size":"4\tcm"}]'])).toBe(at(2, inA, 'there is a tab inside the text; use a space'));
    expect(found(['[{"slug":"a",', '"size":"a\\qb"}]'])).toBe(at(2, inA, 'a \\ inside the text must be written \\\\'));
  });
  test('Windows line ends give the same line number', () => {
    expect(found(['[', '{', '"slug":"a",', '"price":20%', '}', ']'], '\r\n')).toBe(at(4, inA, 'write only the number, without quotes, % or ₹'));
    expect(found(['[', '{', '"slug":"a",', '"price":1', '"stock":1', '}', ']'], '\r\n')).toBe(at(4, inA, 'a comma is missing at the end of this line'));
  });
  test('a product with no slug and no name is named by its place in the list', () => {
    expect(found(['[', '{"price":1},', '{"price":2%}', ']'])).toBe(at(3, ', in entry 2', 'write only the number, without quotes, % or ₹'));
  });
});
