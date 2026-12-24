// R-46: a deploy address in the repository must fail check:pii. The rule belongs to scripts/ci/check-pii.mjs and waits
// in work/PB-2/check-pii.patch. Until that is applied, this test takes the rule from the patch, afterwards the real one.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RULES, scanFiles } from '../../scripts/ci/check-pii.mjs';

const inPlace = RULES.find((r) => r.name === 'deploy-hook');
const fromPatch = () => {
  const line = readFileSync('work/PB-2/check-pii.patch', 'utf8').split('\n').find((l) => /^\+.*name: 'deploy-hook'/.test(l));
  return new RegExp(line.match(/re: \/(.+)\/ \},$/)[1]);
};
const rule = inPlace ? inPlace.re : fromPatch();
// Made up, and put together here so that this file stays clean.
const hook = (path, id = 'a1b2c3d4-0000') => ['https://api.cloudflare.com/client/v4', path, 'deploy_hooks', id].join('/');

describe('the rule for deploy addresses', () => {
  it('finds one of Workers and one of Pages', () => {
    for (const path of ['workers/builds', 'pages/webhooks']) expect(rule.test(`url: "${hook(path)}"`), path).toBe(true);
  });
  it('leaves the documentation form and the pattern in Publish.gs alone', () => {
    for (const text of [hook('workers/builds', '<DEPLOY_HOOK_ID>'), hook('workers/builds', '...'), readFileSync('apps-script/Publish.gs', 'utf8')]) expect(rule.test(text)).toBe(false);
  });
  it.runIf(inPlace)('a file with one fails the check', () => {
    expect(scanFiles(['a.md'], () => hook('workers/builds')).failing.map((h) => h.rule)).toContain('deploy-hook');
  });
});
