// The CI guard scripts must run when they are started through a symlink or a junction. Before this test
// they compared `import.meta.url` (the real path) with `argv[1]` (the link path), found them different
// and did nothing at all: no output, exit code 0, which looks exactly like a pass.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CI_DIR = join(ROOT, 'scripts', 'ci');
const made = [];
afterAll(() => {
  while (made.length) rmSync(made.pop(), { recursive: true, force: true });
});

/** A link to scripts/ci inside a temp folder ("junction" is the type Windows can make without admin rights). */
function linkToCiDir() {
  const dir = mkdtempSync(join(tmpdir(), 'ci-link-'));
  made.push(dir);
  const link = join(dir, 'ci');
  symlinkSync(CI_DIR, link, 'junction');
  return link;
}

describe('guard scripts started through a link still run', () => {
  const link = linkToCiDir();
  const run = (script, ...args) =>
    spawnSync(process.execPath, [join(link, script), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });

  it('seo-lint prints its message (folder not found, exit 2)', () => {
    const r = run('seo-lint.mjs', '--dir', join(tmpdir(), 'seo-lint-no-such-folder'));
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('run npm run build first');
  });
  it('check-pii prints its verdict', () => {
    const r = run('check-pii.mjs');
    expect(r.stdout + r.stderr).toMatch(/check-pii (OK|FAIL)/);
  });
  it.each(['check-deps.mjs', 'check-scope.mjs'])('%s prints something (a verdict or an error, never silence)', (script) => {
    const r = run(script);
    expect((r.stdout + r.stderr).trim().length).toBeGreaterThan(0);
  });
});
