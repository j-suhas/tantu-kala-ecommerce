// A custom request with real photos, then quote, payment link, paid, shipped; what each person sees is printed.
import { test, expect, id, menu, mails } from './kit.mjs';
import { huge, turned, picture, pick, picked, look, colourAt } from './photos.mjs';

test('custom request to shipped', async ({ page, s, context }) => {
  await page.goto('/custom-order/');
  const t = { description: 'A blue peacock, 20 cm\nwith "gold" beads', quantity: '2', occasion: 'Birthday', budget: 'about ₹1500', name: 'Asha Sample', phone: '90000 00001' };
  for (const [k, v] of Object.entries(t)) await id(page, `field-${k}`).fill(v);
  await pick(page, await huge(), await turned(), await picture());
  await picked(page, 3);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible({ timeout: 30_000 });
  console.log(await id(page, 'request-sent').innerText());
  const [r] = s.rows('Requests');
  console.log(JSON.stringify(r, null, 1));
  console.log(mails(s).map((m) => m.subject + '\n' + m.body).join('\n=====\n'));
  console.log('drive', s.g.drive.map((f) => [f.name, f.bytes?.length ?? 0]));
  const files = s.g.drive.filter((f) => f.bytes);
  for (const f of files) { const m = await look(f.bytes).metadata(); console.log(f.name, m.width, m.height, m.orientation, !!m.exif); }
  console.log('red on top?', await colourAt(files[1].bytes, 200, 50));
  console.log(menu(s, 'quoteRequest', 'Requests', r.id, '1200', '100', '', 'YES').join('\n---\n'));
  console.log(s.sheet('Orders').rows);
  expect(s.broken).toEqual([]);
});
