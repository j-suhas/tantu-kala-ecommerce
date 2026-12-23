import { describe, expect, test } from 'vitest';
// @ts-expect-error plain .mjs helper
import { inlineScripts, hashOf, addHashesToHeaders, uncoveredScripts } from '../../scripts/csp-hashes.mjs';

const HEADERS = `/*
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; object-src 'none'
`;

describe('csp-hashes', () => {
  test('inlineScripts finds inline scripts, skips src and data blocks', () => {
    const html =
      '<script>var a=1</script><script src="/x.js"></script><script type="application/ld+json">{"a":1}</script><script type="module">import 1</script>';
    expect(inlineScripts(html)).toEqual(['var a=1', 'import 1']);
  });

  test('hashOf matches the known sha256 base64 form', () => {
    // sha256("") in base64
    expect(hashOf('')).toBe("'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='");
  });

  test('addHashesToHeaders adds hashes to script-src only, once, no unsafe-inline', () => {
    const h = hashOf('var a=1');
    const out = addHashesToHeaders(HEADERS, [h, h]);
    const line = out.split('\n').find((l: string) => l.includes('Content-Security-Policy'))!;
    const scriptSrc = /script-src ([^;]*)/.exec(line)![1];
    expect(scriptSrc).toContain(h);
    expect(scriptSrc.split(h).length).toBe(2);
    expect(scriptSrc).not.toContain('unsafe-inline');
    expect(line).toContain("style-src 'self' 'unsafe-inline'");
  });

  test('addHashesToHeaders is idempotent', () => {
    const once = addHashesToHeaders(HEADERS, [hashOf('x')]);
    expect(addHashesToHeaders(once, [hashOf('x')])).toBe(once);
  });

  test('addHashesToHeaders throws when there is no script-src', () => {
    expect(() => addHashesToHeaders('/*\n  Content-Security-Policy: default-src \'self\'\n', [hashOf('x')])).toThrow();
  });

  test('uncoveredScripts reports scripts whose hash is missing', () => {
    const html = '<script>var a=1</script><script>var b=2</script>';
    const headers = addHashesToHeaders(HEADERS, [hashOf('var a=1')]);
    expect(uncoveredScripts(html, headers)).toEqual(['var b=2']);
    expect(uncoveredScripts(html, addHashesToHeaders(headers, [hashOf('var b=2')]))).toEqual([]);
  });
});
