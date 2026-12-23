// tk-test-data probe: IST stamps around midnight and noon, and odd createdAt values. Run: node work/FIX-1/tests/probe-time.mjs
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../../../scripts/uat/fake-apps-script.mjs';
const dir = mkdtempSync(join(tmpdir(), 'tk-time-'));
const fake = createFake({ siteUrl: '', dataDir: dir, offline: true });
await fake.listen(0);
const base = `http://127.0.0.1:${fake.server.address().port}`;
const o = (createdAt, i) => ({ ref: `TK-0101-${i}`, createdAt, items: [{ slug: 'a', name: 'A', price: 100, qty: 1 }], itemCount: 1, subtotal: 100, payable: 100, customer: { name: 'UAT Time', phone: '+919000000001', address: '12 Test Lane, Kothrud', pincode: '411038' } });
const times = ['2026-08-01T18:29:59Z', '2026-08-01T18:30:00Z', '2026-08-01T06:30:00Z', '2026-08-01T00:00:00Z', '2026-12-31T18:30:00Z', '2026-08-01T10:15:00+05:30', '2026-08-01', '1e12', 1785000000000, 'Sat, 01 Aug 2026 10:15:00 GMT'];
for (const [i, t] of times.entries()) await fetch(`${base}/exec`, { method: 'POST', body: JSON.stringify(o(t, i)) });
const s = fake.snapshot();
s.orders.forEach((r, i) => console.log(JSON.stringify(times[i]).padEnd(34), '->', r.Timestamp, '| Match:', r['Match?']));
console.log('logs:', JSON.stringify(s.logs.slice(0, 3)));
await fake.close(); rmSync(dir, { recursive: true, force: true });
