// Final review 3.1: the build itself writes _redirects from src/config/redirects.mjs, and the URL check
// counts a redirect only when the built site holds it. Runs in a copy in the temp folder, with a
// stand-in for Astro that copies public/ to dist/.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { parseRedirects } from '../../src/lib/redirects.mjs';

const made: string[] = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

const RULE = "export const redirects = [{ from: '/products/gone/', to: '/about/', status: 301 }];";

function shop(redirects = RULE) {
  const root = mkdtempSync(join(tmpdir(), 'redirect-build-'));
  made.push(root);
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  for (const dir of ['scripts', 'src/lib', 'src/config']) cpSync(dir, join(root, dir), { recursive: true });
  write('package.json', '{"type":"module"}');
  write('src/config/redirects.mjs', redirects);
  write('public/robots.txt', '');
  write('node_modules/vite/package.json', '{"name":"vite","type":"module","exports":"./index.js"}');
  write('node_modules/vite/index.js', 'export const loadEnv = () => ({});');
  write('node_modules/astro/astro.js', "require('node:fs').cpSync('public', 'dist', { recursive: true });");
  write('registry.json', JSON.stringify({ urls: [{ path: '/products/gone/' }] }));
  const run = (script: string, ...args: string[]) =>
    spawnSync(process.execPath, [join(root, script), ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_BASE_REF: '' } });
  return { root, write, run };
}

describe('the build and _redirects', () => {
  test('the built site holds the redirect of the config, and the URL check counts it', () => {
    const { root, run } = shop();
    expect(run('scripts/build-site.mjs').status).toBe(0);
    expect(readFileSync(join(root, 'dist/_redirects'), 'utf8')).toContain('/products/gone/ /about/ 301\n');
    const check = run('scripts/check-url-registry.mjs', 'dist', 'registry.json');
    expect(check.stderr).toBe('');
    expect(check.status).toBe(0);
  });

  test('a redirect that the built site lacks does not count', () => {
    const { root, write, run } = shop();
    write('dist/index.html', '');
    const check = run('scripts/check-url-registry.mjs', 'dist', 'registry.json');
    expect(check.status).toBe(1);
    expect(check.stderr).toContain('/products/gone/');
    expect(check.stderr).toContain('src/config/redirects.mjs has a redirect for it, but dist/_redirects does not');
    expect(existsSync(join(root, 'dist/_redirects'))).toBe(false);
  });

  test('a redirect rule that is not valid stops the build before Astro', () => {
    const { root, run } = shop("export const redirects = [{ from: 'gone', to: '/about/', status: 301 }];");
    const build = run('scripts/build-site.mjs');
    expect(build.status).toBe(1);
    expect(build.stderr).toContain('"from" must start with a slash');
    expect(existsSync(join(root, 'dist'))).toBe(false);
  });
});

describe('parseRedirects', () => {
  test('reads the rules back and skips notes and empty lines', () => {
    expect(parseRedirects('# note\n\n/a/ /b/ 301\r\n  /c/   /d/ 301\n')).toEqual([
      { from: '/a/', to: '/b/', status: 301 },
      { from: '/c/', to: '/d/', status: 301 },
    ]);
    expect(parseRedirects('')).toEqual([]);
  });
});
