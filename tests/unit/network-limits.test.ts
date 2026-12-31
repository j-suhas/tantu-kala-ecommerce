// ROB-1 step 3: every call of the site to the network has a time limit. A new `fetch(` in src/ without one turns this red.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Calls that may go without a limit: [file, what the call has to hold, why]. */
const NO_LIMIT: [file: string, holds: RegExp, why: string][] = [
  ['src/components/checkout/Placed.tsx', /keepalive: true.*mode: 'no-cors'/, 'the second copy of "I\'ve paid" that outlives the page: nobody waits for it'],
];

const uncomment = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** The text between the brackets of each `fetch(`. */
function calls(code: string): string[] {
  return [...code.matchAll(/\bfetch\s*\(/g)].map((m) => {
    const from = m.index! + m[0].length;
    let depth = 1;
    let at = from;
    for (; at < code.length && depth; at++) depth += code[at] === '(' ? 1 : code[at] === ')' ? -1 : 0;
    return code.slice(from, at - 1);
  });
}

/** `signal` in the call, and in the same file a timer that ends it. */
function withoutLimit(source: string): string[] {
  const code = uncomment(source);
  const timer = /setTimeout\([\s\S]{0,120}?\.abort\(/.test(code);
  return calls(code).filter((c) => !/AbortSignal\.timeout\(/.test(c) && !(timer && /\bsignal\b/.test(c)));
}

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.(?:[cm]?[jt]sx?|astro)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
const src = files('src').map((path) => [path.replaceAll('\\', '/'), readFileSync(path, 'utf8')] as const);

describe('every network call of the site has a time limit (NFR-5)', () => {
  it('finds the calls that are there', () => {
    const found = src.filter(([, code]) => calls(uncomment(code)).length).map(([path]) => path).sort();
    expect(found).toEqual(['src/components/checkout/Details.tsx', 'src/components/checkout/Placed.tsx', 'src/lib/api-send.ts']);
  });

  it('no fetch( without one, apart from the named ones', () => {
    const open = src.flatMap(([path, code]) => withoutLimit(code).map((call) => ({ path, call: call.replace(/\s+/g, ' ') })));
    const unexplained = open.filter((o) => !NO_LIMIT.some(([file, holds]) => file === o.path && holds.test(o.call)));
    expect(unexplained).toEqual([]);
    expect(open).toHaveLength(NO_LIMIT.length); // an exception that is gone goes from the list too
  });

  it('no other way to call the network that this scan does not read', () => {
    expect(src.filter(([, code]) => /XMLHttpRequest|EventSource|WebSocket/.test(uncomment(code))).map(([p]) => p)).toEqual([]);
  });

  it('sees a call without a limit', () => {
    expect(withoutLimit("fetch('/a')")).toHaveLength(1);
    expect(withoutLimit("fetch(url, { signal: other })"), 'a signal that no timer ends').toHaveLength(1);
    expect(withoutLimit("const t = setTimeout(() => s.abort(), 5);\nfetch(url(a, b), { method: 'POST' })")).toHaveLength(1);
    expect(withoutLimit("const t = setTimeout(() => s.abort(), 5);\nfetch(url(a, b), { signal: s.signal })")).toHaveLength(0);
    expect(withoutLimit('fetch(url, { signal: AbortSignal.timeout(5000) })')).toHaveLength(0);
    // The real files, with the limit taken out.
    for (const name of ['src/components/checkout/Details.tsx', 'src/lib/api-send.ts']) {
      const code = src.find(([path]) => path === name)![1];
      expect(withoutLimit(code), name).toHaveLength(0);
      expect(withoutLimit(code.replace(/signal: stop\.signal,?/, '')), name).toHaveLength(1);
    }
  });
});
