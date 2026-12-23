/**
 * Says in plain words what is wrong in a hand-edited products.json: the line, the product it is in
 * and what to write (CONTENT-FW; NFR-6). Pure. JSON.parse's own message varies with the Node
 * version and often has no line, so this reads the text itself.
 */
const CURLY = /[\u201c\u201d\u2018\u2019]/;
const CURLY_HINT = 'curly quotes (\u201c \u201d) do not work; type straight quotes (")';
const NUMBER_HINT = 'write only the number, without quotes, % or ₹';
const SINGLE_HINT = 'use double quotes ("), not single quotes';
const COMMENT_HINT = 'notes and comments are not allowed in this file; remove it';
const NO_COMMA_HINT = 'a comma is missing at the end of this line';
// Spaces that look like nothing or like a space, pasted from chats and web pages.
const INVISIBLE = /[\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]/;
const INVISIBLE_HINT = 'there is an invisible space here; delete it, and type a normal space if one is needed';
const TWO_COMMAS = 'there are two commas in a row; remove one';
const BEFORE_BRACE = 'a } (and a comma) is missing before this {';
const EXTRA_BRACE = 'there is a } too many here; remove it';
const EOF_HINT = 'the file ends too early; a } or ] is missing at the end';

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

  /** Mistakes that read the same wherever they turn up. */
  const commonSlip = (c: string | undefined) => {
    if (c === undefined) eof();
    else if (CURLY.test(c)) fail(CURLY_HINT);
    else if (c === "'") fail(SINGLE_HINT);
    else if (c === '/') fail(COMMENT_HINT);
  };

  const string = (): string => {
    const start = pos++;
    for (;;) {
      const c = text[pos];
      if (c === '"') break;
      if (c === undefined || c === '\n' || c === '\r') {
        fail(CURLY.test(text.slice(start, pos).slice(-3)) ? CURLY_HINT : 'a closing double quote (") is missing on this line');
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
        commonSlip(c);
        if (c === ',') fail(TWO_COMMAS);
        if (c === '{') fail(BEFORE_BRACE);
        if (c === ']') fail('a } is missing before this ]');
        if (/\d/.test(c!)) fail('a number is written without commas: 1000, not 1,000');
        const word = /^[A-Za-z_]\w*/.exec(text.slice(pos))?.[0];
        fail(word ? `put straight double quotes around the field name: "${word}"` : 'a field name in double quotes is expected here');
      }
      const at = pos;
      const key = string();
      if (keys.has(key) && !repeated) {
        repeated = new Problem(at, `"${key}" is written twice; keep one`);
        repeatedIn = label();
      }
      keys.add(key);
      const keyEnd = pos;
      space();
      if (text[pos] !== ':') fail(`a colon (:) is missing after "${key}"`, keyEnd);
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
      if (text[pos] === ']') fail('remove the comma after the last entry, before ]', comma);
      if (text[pos] === ',') fail(comma < 0 ? 'there is a comma with nothing before it; remove it' : TWO_COMMAS);
      if (text[pos] === '}') fail(top ? EXTRA_BRACE : 'a ] is missing before this }');
      if (top) {
        product++;
        productStart = pos;
      }
      const start = pos;
      const kind = value();
      if (kind === 'string') {
        const word = text.slice(start, pos);
        space();
        // A field name in a list: the { of an object is gone, or the ] of a list of words.
        if (text[pos] === ':') {
          const objects = top || previous === 'object' || key === 'personalisation';
          fail(`a ${objects ? '{' : ']'} is missing before ${word}`, start);
        }
      }
      previous = kind;
      comma = next(']', kind);
      if (comma < 0) return;
    }
  };

  /** After a value: the position of the comma, or -1 at the closing mark. */
  const next = (closer: '}' | ']', kind: string): number => {
    const end = pos;
    space();
    const c = text[pos];
    if (c === ',') return pos++;
    if (c === closer) {
      pos++;
      return -1;
    }
    if (c === undefined) eof();
    if (closer === '}' && c === '{') fail(BEFORE_BRACE);
    if (closer === '}' && c === ']') fail('a } is missing before this ]');
    if (closer === ']' && c === '}') fail(depth === 1 ? EXTRA_BRACE : 'a ] is missing before this }');
    if (c === '/') fail(COMMENT_HINT);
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
      productStart = -1;
      fail('there is extra text after the end of the list; remove it');
    }
  } catch (e) {
    if (!(e instanceof Problem)) throw e;
    return report(e, e.hint === EOF_HINT || e.hint.startsWith('there is extra text') ? '' : label());
  }
  return repeated ? report(repeated, repeatedIn) : null;
}
