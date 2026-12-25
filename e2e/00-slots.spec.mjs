// CI-E2E: two workers place an order at the same time and each sees only its own. Each step waits for
// the other test, so with a shared fake sheet one reset would wipe, or the sheet would hold, the other
// order. The name sorts first so both tests start while two workers are free. With one worker (a plain
// local run) the tests simply run one after the other.
import { test, expect } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FAKE } from '../playwright.config.mjs';

test.describe.configure({ mode: 'parallel' });

for (const [mine, other] of [['A', 'B'], ['B', 'A']]) {
  test(`slots: order ${mine} is the only one on this worker's sheet`, async ({ request, baseURL }, testInfo) => {
    // process.ppid is the Playwright main process: the same for both workers, new on every run.
    const dir = join(testInfo.config.rootDir, '..', 'test-results', `slots-${process.ppid}-${testInfo.project.name}-${testInfo.repeatEachIndex}`);
    const meet = async (step) => {
      if (testInfo.config.workers < 2) return;
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${mine}-${step}`), '');
      await expect
        .poll(() => existsSync(join(dir, `${other}-${step}`)), { message: `no second worker reached "${step}"`, timeout: 30_000 })
        .toBe(true);
    };
    await request.post(`${FAKE}/__reset`);
    await meet('reset');
    // A piece of this site at the price of its own list, which the fake reads too.
    const feed = await (await request.get('/pricing.json')).json();
    const piece = feed.products.find((p) => p.status !== 'sold_out' && !p.includes.length && !p.personalisation.length);
    const send = (clientTotals) =>
      request.post(`${FAKE}/exec`, {
        data: JSON.stringify({
          v: 1,
          action: 'order.create',
          key: `FAKE-slot-key-000000${mine}0`,
          buildId: feed.buildId,
          hp: '',
          payload: {
            items: [{ slug: piece.slug, qty: 1 }],
            customer: { name: 'UAT Tester', phone: '9000000001', address: '12 Test Lane', pincode: '411038' },
            note: `slot ${mine}`,
            clientTotals,
          },
        }),
      });
    // The first answer says what it costs; with that the order is taken.
    const asked = await (await send({ itemsSubtotal: 0, discount: 0, delivery: 0, wrapFee: 0, total: 0 })).json();
    expect(asked.error.code).toBe('PRICE_CHANGED');
    expect((await (await send(asked.error.detail.totals)).json()).ok).toBe(true);
    await meet('ordered');
    const { orders } = await (await request.get(`${FAKE}/api/state`)).json();
    expect(orders.map((o) => o.note)).toEqual([`slot ${mine}`]);
    // The site this worker drives and the sheet it reads belong to the same slot.
    expect(Number(new URL(baseURL).port) - 4321).toBe(Number(new URL(FAKE).port) - 8787);
    // The code of its cart must send orders to this slot's sheet and no other. Most of it loads later, so the files
    // that a script names are read too.
    const todo = [await (await request.get('/cart/')).text()];
    const read = new Set();
    const found = new Set();
    while (todo.length) {
      const code = todo.pop();
      for (const [address] of code.matchAll(/http:\/\/[\w.]+:\d+\/exec/g)) found.add(address);
      for (const [name] of code.matchAll(/[\w.-]+\.js(?=["'`])/g)) {
        if (read.has(name)) continue;
        read.add(name);
        const file = await request.get(`/_astro/${name}`);
        if (file.ok()) todo.push(await file.text());
      }
    }
    expect([...found]).toEqual([`${FAKE}/exec`]);
  });
}
