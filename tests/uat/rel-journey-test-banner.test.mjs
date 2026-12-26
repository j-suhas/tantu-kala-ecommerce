// REL journey J-1: the owner's own test run (`npm run uat`, `npm run uat:phone`) takes real-looking orders and
// shows the shop's real UPI ID and a working UPI link, so it has to say that it is a test shop. UAT.md: "Do not
// pay in any test. Every test page says so at the top."
//   node --test tests/uat/rel-journey-test-banner.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { slotFrom } from '../../scripts/uat/slot.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const slot = slotFrom(process.env.TK_UAT_SLOT ?? 47);
const page = `http://127.0.0.1:${4321 + slot * 10}/cart/`;

test('the phone test run says "Test shop" at the top of the cart', { timeout: 600_000 }, async () => {
  // The same run as `npm run uat:phone`, kept on this computer. It builds the site and serves it itself.
  const run = spawn(process.execPath, ['scripts/uat/uat.mjs', '--phone'], {
    cwd: root,
    env: { ...process.env, TK_UAT_SLOT: String(slot), TK_UAT_LAN: '127.0.0.1' },
    stdio: 'ignore',
  });
  try {
    let html;
    while (!html) {
      assert.equal(run.exitCode, null, 'the test run stopped before the cart page answered');
      await new Promise((r) => setTimeout(r, 2000));
      html = await fetch(page).then((r) => (r.ok ? r.text() : undefined)).catch(() => undefined);
    }
    assert.match(html, /data-testid="test-shop"/, 'no test-shop line on the cart of the test run');
  } finally {
    run.kill();
  }
});
