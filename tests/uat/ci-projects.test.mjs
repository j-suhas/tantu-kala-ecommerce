// CI-E2E: the shorter pull-request list must not silently drop a test. A spec that limits a test to
// one project (`project.name !== 'iphone'`) has to run on that project in CI, or the test only ever
// reports "skipped" there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Every file Playwright would run, by its default rule, not only *.spec.mjs.
const specs = readdirSync('e2e', { recursive: true }).map(String).filter((f) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(f));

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
const hits = (list, file) => list.some((re) => re.test(`e2e/${file}`) && re.test(`e2e\\${file}`));
const runs = (project, file) => (!project.testMatch || hits(project.testMatch, file)) && !hits(project.testIgnore ?? [], file);
const name = (file) => file.replace(/\.(spec|test)\.[cm]?[jt]sx?$/, '');

test('without CI: all four projects, every spec, one worker', async () => {
  const { default: config } = await load(false);
  assert.equal(config.workers, 1);
  assert.deepEqual(config.projects.map((p) => p.name), ['android', 'android-small', 'iphone', 'desktop']);
  assert.ok(config.projects.every((p) => !p.testMatch && !p.testIgnore && !p.grep && !p.grepInvert));
  assert.equal(config.webServer.length, 2); // the site, and the one with another word at the switch
});

test('with CI: android-small runs everything but the named specs of looks, whatever the file is called', async () => {
  const { default: config, NOT_IN_CI } = await load(true);
  const small = config.projects.find((p) => p.name === 'android-small');
  // Unfiltered: a new .spec.ts or .test.mjs must not run locally and be missing from every CI project.
  assert.ok(!small.testMatch && !small.grep && !small.grepInvert);
  assert.deepEqual(specs.filter((f) => !runs(small, f)).map(name).sort(), Object.keys(NOT_IN_CI).sort());
  for (const file of ['x.spec.ts', 'x.test.mjs', 'x-l3-3-look.spec.mjs', 'l3-3-looks.spec.mjs']) assert.ok(runs(small, file), file);
  const iphone = config.projects.find((p) => p.name === 'iphone');
  for (const file of ['x-data.spec.mjs', 'x-data.spec.ts', 'x-data.test.mjs']) assert.ok(runs(iphone, file), file);
  assert.equal(config.webServer.length, config.workers + 1); // one more: another word at the switch, for all workers
  assert.equal(new Set(config.webServer.map((s) => s.url)).size, config.workers + 1);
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

// An engine difference in these costs an order. Name patterns miss a spec, so what it does decides.
const USES = /tk_cart|localStorage|sessionStorage|#add-btn|#submit-btn|\.fill\(|FAKE/;

test('with CI: a spec that uses the cart, storage, a form or the order sheet runs on iphone, or says why not', async () => {
  const { default: config, NOT_ON_IPHONE = {}, NOT_ON_DESKTOP, NOT_IN_CI } = await load(true);
  const iphone = config.projects.find((p) => p.name === 'iphone');
  const missing = specs.filter((f) => USES.test(readFileSync(`e2e/${f}`, 'utf8')) && !runs(iphone, f) && !NOT_ON_IPHONE[name(f)] && !NOT_IN_CI[name(f)]);
  assert.deepEqual(missing, []);
  for (const list of [NOT_ON_IPHONE, NOT_ON_DESKTOP, NOT_IN_CI])
    assert.deepEqual(Object.keys(list).filter((n) => !specs.map(name).includes(n)), [], 'an exemption for a spec that is gone');
});

test('with CI: what guards money, orders and a payment runs on a phone of each engine and on the computer', async () => {
  const { default: config } = await load(true);
  const on = (project) => specs.filter((f) => runs(config.projects.find((p) => p.name === project), f)).map(name);
  for (const spec of ['core-order', 'l3-3-device-publish', 'l3-3-device-ways', 'qa-buy-device'])
    for (const project of ['android-small', 'iphone', 'desktop']) assert.ok(on(project).includes(spec), `${spec} on ${project}`);
  for (const spec of ['l3-1-journey', 'l3-1-press', 'l3-3-pay', 'l3-3-tabs', 'rob-1-network'])
    for (const project of ['android-small', 'iphone']) assert.ok(on(project).includes(spec), `${spec} on ${project}`);
});

test('a spec or test that builds the site gives it a local order address and its own folder', () => {
  // Without the override a build takes the live order address; left in dist/ it could be deployed.
  const builds = /astro\.js['"]\)?,\s*['"]build['"]|(exec|spawn)\w*\([^)]*npm[^)]*build/;
  const files = ['e2e', 'tests'].flatMap((dir) =>
    readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.[cm]?[jt]s$/.test(f)).map((f) => `${dir}/${f}`));
  assert.ok(files.some((f) => builds.test(readFileSync(f, 'utf8'))), 'the pattern finds no build at all');
  const unsafe = files.filter((f) => {
    const src = readFileSync(f, 'utf8');
    return builds.test(src) && !(src.includes('PUBLIC_ORDER_WEBHOOK_URL') && src.includes('--outDir'));
  });
  assert.deepEqual(unsafe, []);
});
