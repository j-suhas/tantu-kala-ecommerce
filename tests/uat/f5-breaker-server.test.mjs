// F-5 breaker, finding F5-B3 end to end: an honest order at the price the site shows, recorded by
// the real Code.gs through the local fake. Fails until Code.gs uses the site's rounding.
// Run: node --test tests/uat/f5-breaker-server.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../../scripts/uat/fake-apps-script.mjs';
import { payablePrice } from '../../src/lib/pricing.ts';

const COUPON = { minSubtotal: 500, percentOff: 20 }; // as in src/config/site.mjs
const cases = [
  { price: 179, discountPercent: 10, qty: 2, name: 'control: 10% off 179, two pieces' },
  { price: 150, discountPercent: 18, qty: 1, name: 'FINDING F5-B3: 18% off 150, one piece' },
  {
    price: 180,
    discountPercent: 45,
    qty: 5,
    name: 'FINDING F5-B3: 45% off 180, five pieces (just under the offer line)',
  },
];

for (const c of cases) {
  const todo = c.name.startsWith('FINDING') ? 'F-6: Code.gs still has the old rounding' : false;
  test(`${c.name} is recorded with Match? = YES and no warning`, { todo }, async () => {
    const product = {
      slug: 'uat-a',
      name: 'UAT Piece',
      price: c.price,
      discountPercent: c.discountPercent,
      status: 'available',
    };
    const site = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          products: [product],
          coupons: { autoOrderValue: [COUPON] },
          shipping: { flat: 0, freeAbove: 0 },
        }),
      );
    });
    await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
    const dataDir = mkdtempSync(join(tmpdir(), 'tk-f5-breaker-'));
    const fake = createFake({
      siteUrl: `http://127.0.0.1:${site.address().port}`,
      dataDir,
      offline: true,
    });
    await fake.listen(0);
    try {
      const base = `http://127.0.0.1:${fake.server.address().port}`;
      const unit = payablePrice(product); // what the card, the product page and the cart show
      const subtotal = unit * c.qty;
      assert.ok(subtotal < COUPON.minSubtotal, 'these carts are below the offer line');
      await fetch(`${base}/exec`, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({
          ref: 'TK-0101-F5B3',
          createdAt: '2026-12-23T06:30:00.000Z',
          items: [{ slug: product.slug, name: product.name, price: unit, qty: c.qty }],
          itemCount: c.qty,
          subtotal,
          coupon: null,
          shipping: 0,
          payable: subtotal,
          customer: {
            name: 'UAT Tester',
            phone: '+919000000001',
            address: '12 Test Lane, Kothrud',
            city: 'Pune',
            state: 'Maharashtra',
            pincode: '411038',
          },
        }),
      });
      const s = await (await fetch(`${base}/api/state`)).json();
      const row = s.orders[0];
      const warning = s.outbox[0].body
        .split('\n')
        .filter((l) => l.startsWith('***'))
        .join(' ');
      assert.equal(
        row['Match?'],
        'YES',
        `customer pays ${row['To Pay (client)']}, script expects ${row['Verified Total']}. ${s.outbox[0].subject}. ${warning}`,
      );
      assert.equal(warning, '');
    } finally {
      await fake.close();
      site.close();
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
}
