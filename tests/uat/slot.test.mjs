// CI-E2E: a slot number out of range is an error. It used to be cut down to 9 without a word, so
// "slot 10" quietly shared slot 9's ports and test sheet with whoever was running there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpus } from 'node:os';

const MESSAGE = /TK_UAT_SLOT must be a whole number from 0 to 49/;

// A made-up backend stops uat.mjs right after it has read the slot, so nothing is started or cleared.
const uat = (slot) =>
  spawnSync(process.execPath, ['scripts/uat/uat.mjs', '--ci', '--backend', 'none'], {
    env: { ...process.env, TK_UAT_SLOT: slot },
    encoding: 'utf8',
    timeout: 30_000,
  });

test('uat.mjs refuses a slot it cannot use', () => {
  for (const bad of ['50', '999', '-1', '1.5', 'two']) {
    const run = uat(bad);
    assert.equal(run.status, 1, bad);
    assert.match(run.stderr, MESSAGE, bad);
  }
  for (const good of ['', '0', '9', '10', '49']) assert.match(uat(good).stderr, /--backend must be/, `"${good}"`);
});

const config = async (env) => {
  const keep = { CI: process.env.CI, TK_UAT_SLOT: process.env.TK_UAT_SLOT };
  const set = (values) => {
    for (const [k, v] of Object.entries(values)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  set({ CI: undefined, TK_UAT_SLOT: undefined, ...env });
  try {
    return await import(`../../playwright.config.mjs?${new URLSearchParams(env)}`);
  } finally {
    set(keep);
  }
};

test('the Playwright config refuses it too, and uses slot 10 as slot 10', async () => {
  await assert.rejects(config({ TK_UAT_SLOT: '50' }), MESSAGE);
  assert.equal((await config({ TK_UAT_SLOT: '10' })).FAKE, 'http://localhost:8887');
});

test('in CI the last worker slot must still be in range', { skip: cpus().length < 2 && 'one CPU, one worker' }, async () => {
  await assert.rejects(config({ CI: '1', TK_UAT_SLOT: '49' }), MESSAGE);
});
