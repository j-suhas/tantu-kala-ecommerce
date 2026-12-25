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
    const ref = `TK-SLOT-${mine}`;
    await request.post(`${FAKE}/__reset`);
    await meet('reset');
    const sent = await request.post(`${FAKE}/exec`, {
      data: JSON.stringify({
        ref,
        createdAt: new Date().toISOString(),
        items: [{ slug: 'slot-check', name: 'Slot check', price: 100, qty: 1 }],
        itemCount: 1,
        subtotal: 100,
        coupon: null,
        shipping: 0,
        payable: 100,
        customer: { name: 'UAT Tester', phone: '9000000001', address: '12 Test Lane', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
      }),
    });
    expect(await sent.json()).toEqual({ ok: true });
    await meet('ordered');
    const { orders } = await (await request.get(`${FAKE}/api/state`)).json();
    expect(orders.map((o) => o['Order Ref'])).toEqual([ref]);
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
