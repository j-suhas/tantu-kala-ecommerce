// CI-E2E: the shorter pull-request list must not silently drop a test. A spec that limits a test to
// one project (`project.name !== 'iphone'`) has to run on that project in CI, or the test only ever
// reports "skipped" there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const specs = readdirSync('e2e').filter((f) => f.endsWith('.spec.mjs'));

const load = async (ci) => {
  const before = process.env.CI;
  if (ci) process.env.CI = '1';
  else delete process.env.CI;
  try {
    return await import(`../../playwright.config.mjs?ci=${ci}`);
  } finally {
    if (before === undefined) delete process.env.CI;
    else process.env.CI = before;
  }
};
const runs = (project, file) => project.testMatch.some((re) => re.test(`e2e/${file}`) && re.test(`e2e\\${file}`));

test('without CI: all four projects, every spec, one worker', async () => {
  const { default: config } = await load(false);
  assert.equal(config.workers, 1);
  assert.deepEqual(config.projects.map((p) => p.name), ['android', 'android-small', 'iphone', 'desktop']);
  assert.ok(config.projects.every((p) => !p.testMatch && !p.testIgnore && !p.grep && !p.grepInvert));
  assert.equal(config.webServer.length, 1);
});

test('with CI: every spec runs on android-small', async () => {
  const { default: config } = await load(true);
  const small = config.projects.find((p) => p.name === 'android-small');
  assert.deepEqual(specs.filter((f) => !runs(small, f)), []);
  assert.equal(config.webServer.length, config.workers);
  assert.equal(new Set(config.webServer.map((s) => s.url)).size, config.workers);
});

test('with CI: a spec with a test for one project only runs on that project', async () => {
  const { default: config } = await load(true);
  const missing = [];
  for (const file of specs) {
    const only = readFileSync(`e2e/${file}`, 'utf8').matchAll(/project\.name\s*!==\s*'([\w-]+)'/g);
    for (const [, name] of only) {
      const project = config.projects.find((p) => p.name === name);
      if (!project || !runs(project, file)) missing.push(`${file} on ${name}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});
