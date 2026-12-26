/**
 * Says in plain words what is wrong in a hand-edited products.json: the line, the product it is in
 * and what to write (CONTENT-FW; NFR-6). Pure. JSON.parse's own message varies with the Node
 * version and often has no line, so this reads the text itself.
 *
 * The reader will do what a message says, so no message guesses: where the cause cannot be known,
 * it says only what is known.
 */
const CURLY = /[\u201c\u201d\u2018\u2019]/;
const CURLY_HINT = 'curly quotes (\u201c \u201d) do not work; type straight quotes (")';
const NUMBER_HINT = 'write only the number, without quotes, % or ₹';
const SINGLE_HINT = 'use double quotes ("), not single quotes';
const COMMENT_HINT = 'notes and comments are not allowed in this file; remove the note (to hide a product, write "status": "hidden")';
const NO_COMMA_HINT = 'a comma is missing at the end of this line';
const NO_QUOTE_HINT = 'a closing double quote (") is missing on this line; text must stay on one line';
// Spaces that look like nothing or like a space, pasted from chats and web pages.
const INVISIBLE = /[\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]/;
const INVISIBLE_HINT = 'there is an invisible space here; delete it, and type a normal space if one is needed';
const TWO_COMMAS = 'there are two commas in a row; remove one';
const BEFORE_BRACE = 'a } (and a comma) is missing before this {';
const EXTRA_BRACE = 'there is a } too many here; remove it';
const EXTRA_OPEN = 'there is a { too many here; remove it';
const MISMATCH = 'the brackets do not match here; compare with another product that works';
const EOF_HINT = 'the file ends too early, so its end is missing; check that no product was lost, then close it with } and ]';
const OUTSIDE =
  'there are products after the ] that ends the list; do not delete them: move them above the closing ], or remove the ] that comes too early';
const NO_LIST = 'the list of products must start with [ before the first one and end with ] after the last';
const EXTRA_TEXT = 'there is extra text after the end of the list; remove it';
/** Fields that hold a list: keeping only one of two would lose what is in the other. */
const LIST_FIELD = /^(images|includes|tags|personalisation|options)$/;
/** Fields of a product, to tell a field name in a list from a word of the list. */
const PRODUCT_FIELD =
  /^"(slug|name|price|image|images|shortDescription|description|status|tags|includes|pieces|personalisation|discountPercent|stock|leadTimeDays|shippingClass|size|addedOn)"$/;

class Problem {
  readonly at: number;
  readonly hint: string;
  constructor(at: number, hint: string) {
    this.at = at;
    this.hint = hint;
  }
}

export function findJsonProblem(text: string): string | null {
  let pos = 0;
  let depth = 0;
  let product = 0; // 1-based number of the entry being read
  let productStart = -1;
  let repeated: Problem | null = null;
  let repeatedIn = '';

  const fail = (hint: string, at = pos): never => {
    throw new Problem(at, hint);
  };
  const space = () => {
    while (pos < text.length && ' \t\r\n'.includes(text[pos])) pos++;
    if (INVISIBLE.test(text[pos] ?? '')) fail(INVISIBLE_HINT);
  };
  const eof = () => fail(EOF_HINT, text.trimEnd().length);
  const slash = () => fail(/^\/[/*]/.test(text.slice(pos, pos + 2)) ? COMMENT_HINT : 'a / does not belong here');
  /** A { where it cannot be: a fix is named only when what follows is surely a new product. */
  const newProduct = () => fail(/^\{\s*"(slug|name)"\s*:/.test(text.slice(pos)) ? BEFORE_BRACE : MISMATCH);
  /** A } inside a list. Only a } that ends a product shows what went wrong. */
  const braceInList = (top: boolean, objects: boolean) => {
    const endsProduct = /^\}\s*($|\]|,?\s*\{|,\s*$)/.test(text.slice(pos));
    fail(!endsProduct || (!top && objects) ? MISMATCH : top ? EXTRA_BRACE : 'a ] is missing before this }');
  };

  /** Mistakes that read the same wherever they turn up. */
  const commonSlip = (c: string | undefined) => {
    if (c === undefined) eof();
    else if (CURLY.test(c)) fail(CURLY_HINT);
    else if (c === "'") fail(SINGLE_HINT);
    else if (c === '/') slash();
  };

  const string = (): string => {
    const start = pos++;
    for (;;) {
      const c = text[pos];
      if (c === '"') break;
      if (c === undefined || c === '\n' || c === '\r') {
        // Only a closing curly quote counts: the apostrophe in Mom’s is part of the text.
        fail(/[\u201c\u201d]\s*,?\s*$/.test(text.slice(start, pos)) ? CURLY_HINT : NO_QUOTE_HINT);
      }
      if (c < ' ') fail('there is a tab inside the text; use a space');
      if (c === '\\') {
        const escape = /^\\(["\\/bfnrt]|u[0-9a-fA-F]{4})/.exec(text.slice(pos, pos + 6));
        if (!escape) fail('a \\ inside the text must be written \\\\');
        pos += escape![0].length;
      } else pos++;
    }
    pos++;
    return JSON.parse(text.slice(start, pos));
  };

  /** Something other than a field name where a field name belongs. */
  const badKey = (c: string | undefined, firstKey: boolean) => {
    commonSlip(c);
    if (c === ',') fail(TWO_COMMAS);
    if (c === '{') {
      if (firstKey) fail(EXTRA_OPEN);
      newProduct();
    }
    if (c === ']') fail(MISMATCH);
    if (/\d/.test(c!)) {
      // 1,000 or 1,00,000, typed without spaces. Anything else may be two values.
      const thousands = /(^|[^\d.])\d{1,3}(,\d\d)*,$/.test(text.slice(0, pos)) && /^\d{2,3}(?![\d.])/.test(text.slice(pos));
      fail(thousands ? 'a number is written without commas: 1000, not 1,000' : 'there is a number here with no field name; a field takes one number');
    }
    const word = /^[A-Za-z_]\w*/.exec(text.slice(pos))?.[0];
    fail(word ? `put straight double quotes around the field name: "${word}"` : 'a field name in double quotes is expected here');
  };

  const object = () => {
    const keys = new Set<string>();
    pos++;
    space();
    if (text[pos] === '}') return void pos++;
    let comma = -1;
    for (;;) {
      space();
      const c = text[pos];
      if (c !== '"') {
        if (c === '}') fail('remove the comma after the last entry, before }', comma);
        badKey(c, keys.size === 0);
      }
      const at = pos;
      const key = string();
      if (keys.has(key) && !repeated) {
        const merged = key === 'slug' || key === 'name';
        repeated = new Problem(
          at,
          merged
            ? `"${key}" is written twice in one product; if two products have run together, put }, { between them, if not, keep one`
            : LIST_FIELD.test(key)
              ? `"${key}" is written twice; join them into one list`
              : `"${key}" is written twice; keep one`,
        );
        repeatedIn = label();
      }
      keys.add(key);
      const keyEnd = pos;
      space();
      if (text[pos] !== ':') {
        const alone = ',}]'.includes(text[pos] ?? ' ');
        fail(
          alone
            ? `"${key}" stands alone here: a field needs a colon (:) and a value, and a list needs [ before its first word`
            : `a colon (:) is missing after "${key}"`,
          keyEnd,
        );
      }
      pos++;
      const kind = value(key);
      comma = next('}', kind);
      if (comma < 0) return;
    }
  };

  /** `key` is the field the list belongs to; '' for the list of products and lists inside lists. */
  const array = (key: string) => {
    pos++;
    space();
    if (text[pos] === ']') return void pos++;
    const top = depth === 1;
    let comma = -1;
    let previous = '';
    for (;;) {
      space();
      const objects = top || key === 'personalisation' || previous === 'object';
      if (text[pos] === ']') fail('remove the comma after the last entry, before ]', comma);
      if (text[pos] === ',') fail(comma < 0 ? 'there is a comma with nothing before it; remove it' : TWO_COMMAS);
      if (text[pos] === '}') braceInList(top, objects);
      if (top) {
        product++;
        productStart = pos;
      }
      const start = pos;
      const kind = value();
      if (kind === 'string') {
        const word = text.slice(start, pos);
        space();
        // A field name in a list: the { of an object is gone, or the ] of a list of words, or
        // a bracket somewhere above is wrong.
        if (text[pos] === ':') {
          if (objects && word === (top ? '"slug"' : '"id"')) fail(`a { is missing before ${word}`, start);
          if (!top && PRODUCT_FIELD.test(word)) fail(`a ] is missing before ${word}`, start);
          fail(objects ? MISMATCH : `${word} is followed by a : inside a list; compare with another product that works`, start);
        }
      }
      previous = kind;
      comma = next(']', kind, objects);
      if (comma < 0) return;
    }
  };

  /** After a value: the position of the comma, or -1 at the closing mark. */
  const next = (closer: '}' | ']', kind: string, objects = false): number => {
    const end = pos;
    space();
    const c = text[pos];
    if (c === ',') return pos++;
    if (c === closer) {
      pos++;
      return -1;
    }
    if (c === undefined) eof();
    if (closer === '}' && c === '{') newProduct();
    if (closer === '}' && c === ']') fail(MISMATCH);
    if (closer === ']' && c === '}') braceInList(depth === 1, objects);
    if (c === '/') slash();
    if (c === '%' || c === '₹' || (kind === 'number' && /[A-Za-z]/.test(c!))) fail(NUMBER_HINT);
    if (CURLY.test(c!)) fail(CURLY_HINT);
    if (text.slice(end, pos).includes('\n') && /["{[\d-]/.test(c!)) fail(NO_COMMA_HINT, end - 1);
    return fail(
      kind === 'string'
        ? 'a comma is missing, or there is a " inside the text (write it as \\")'
        : 'a comma or a closing } or ] is missing here',
    );
  };

  const value = (key = ''): 'string' | 'number' | 'object' | 'other' => {
    space();
    const c = text[pos];
    if (c === '{' || c === '[') {
      depth++;
      if (c === '{') object();
      else array(key);
      depth--;
      return c === '{' ? 'object' : 'other';
    }
    if (c === '"') {
      string();
      return 'string';
    }
    commonSlip(c);
    if (/[\d-]/.test(c!)) {
      if (/^-?0\d/.test(text.slice(pos, pos + 3))) fail('a number cannot start with 0; write it without the 0 in front');
      const number = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(pos));
      if (!number) fail(NUMBER_HINT);
      pos += number![0].length;
      if (pos < text.length && !' \t\r\n,}]/'.includes(text[pos]) && !INVISIBLE.test(text[pos])) fail(NUMBER_HINT);
      return 'number';
    }
    const literal = /^(true|false|null)(?![\w])/.exec(text.slice(pos));
    if (literal) {
      pos += literal[0].length;
      return 'other';
    }
    if (c === '₹' || c === '+' || c === '.') fail(NUMBER_HINT);
    if (c === ',' || c === '}' || c === ']' || c === ':') fail('a value is missing');
    const word = text.slice(pos).split(/[,}\]\n\r]/)[0].trim();
    return fail(`text needs straight double quotes around it: "${word}"`);
  };

  /** `, in product "slug"` for the entry being read, or '' outside the list. */
  const label = (): string => {
    if (productStart < 0) return '';
    const own = text.slice(productStart).split(/\}\s*,?\s*\{/)[0];
    const found = /"slug"\s*:\s*"([^"\n]*)"/.exec(own) ?? /"name"\s*:\s*"([^"\n]*)"/.exec(own);
    return found ? `, in product "${found[1]}"` : `, in entry ${product}`;
  };

  const report = (p: Problem, where: string) =>
    `products.json, line ${text.slice(0, p.at).split('\n').length}${where}: ${p.hint}`;

  try {
    if (text.charCodeAt(0) === 0xfeff) fail('the file starts with an invisible mark; save it as "UTF-8", not "UTF-8 with BOM"');
    if (!text.trim()) fail('the file is empty');
    value();
    space();
    if (pos < text.length) {
      // Anything that looks like part of a product must be moved, never removed.
      if (!/[{":]/.test(text.slice(pos))) fail(EXTRA_TEXT);
      fail(text.trimStart().startsWith('[') ? OUTSIDE : NO_LIST);
    }
  } catch (e) {
    if (!(e instanceof Problem)) throw e;
    return report(e, [EOF_HINT, EXTRA_TEXT, OUTSIDE, NO_LIST].includes(e.hint) ? '' : label());
  }
  return repeated ? report(repeated, repeatedIn) : null;
}
