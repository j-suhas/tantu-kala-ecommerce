// CONTENT-FW: `npm run optimize` must never cost a photo. It deletes only when asked (`--prune`),
// only while the product file has no mistakes, and never a file the product file names.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, test } from 'vitest';
import { isUnused, namesIn, planImages } from '../../scripts/image-plan.mjs';

describe('which pictures are made', () => {
  test('every photo of a product once, and only `image` makes the share picture', () => {
    expect(
      planImages([
        { slug: 'a', image: 'a.jpg', images: ['a-side.jpg', 'a-back.png', 'a.jpg'] },
        { slug: 'b', image: 'b.jpg', images: null },
        null,
      ]),
    ).toEqual([
      { slug: 'a', base: 'a', share: true },
      { slug: 'a', base: 'a-side', share: false },
      { slug: 'a', base: 'a-back', share: false },
      { slug: 'b', base: 'b', share: true },
    ]);
    expect(planImages({ not: 'a list' })).toEqual([]);
  });
});

describe('which pictures no product uses', () => {
  const unused = (data: unknown, file: string) => isUnused(file, namesIn(data));

  test('a file named anywhere in the product file is used, whatever the slip', () => {
    for (const data of [
      [{ image: ['a.jpg', 'blue.jpg'] }],
      [{ imags: 'blue.jpg' }],
      [{ image: 'Blue.JPG' }],
      [{ image: ' blue.jpg ' }],
      [{ images: 'a.jpg, blue.jpg' }],
      [{ image: 'photos/blue.jpg' }],
      { wrapped: [{ deep: [{ x: 'blue' }] }] },
    ]) {
      for (const file of ['blue.jpg', 'blue.webp', 'blue.png']) expect(unused(data, file), JSON.stringify(data) + file).toBe(false);
    }
  });
  test('other pictures are unused, and other files are left alone', () => {
    const data = [{ image: 'blue.jpg' }];
    for (const file of ['old.jpg', 'old.webp', 'old.jpeg', 'old.png', 'blue-2.jpg']) expect(unused(data, file), file).toBe(true);
    expect(unused(data, 'notes.txt')).toBe(false);
  });
});

// The real script, copied with what it imports into a temp folder with made-up pictures. `sharp` is
// linked in; the real folders are never touched.
describe('the script', () => {
  const made: { root: string; link: string }[] = [];
  afterEach(() =>
    made.splice(0).forEach(({ root, link }) => {
      unlinkSync(link); // the link first, so removing the folder cannot reach the real package
      rmSync(root, { recursive: true, force: true });
    }),
  );

  const piece = (over: Record<string, unknown> = {}) => ({
    slug: 'piece',
    shortDescription: 'A made-up line for the piece.',
    name: 'Piece',
    price: 100,
    image: 'main.jpg',
    images: ['side.jpg'],
    status: 'available',
    tags: ['type:rakhis'],
    ...over,
  });

  async function shop(catalogue: unknown) {
    const root = mkdtempSync(join(tmpdir(), 'optimize-'));
    const at = (file: string) => {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      return join(root, file);
    };
    const link = at('node_modules/sharp');
    symlinkSync(resolve('node_modules/sharp'), link, 'junction');
    made.push({ root, link });
    for (const f of [
      'scripts/optimize-images.mjs',
      'scripts/image-plan.mjs',
      'src/lib/content.ts',
      'src/lib/content-json.ts',
      'src/config/taxonomy.mjs',
    ]) {
      copyFileSync(f, at(f));
    }
    writeFileSync(at('package.json'), '{"type":"module"}');
    writeFileSync(at('src/data/products.json'), typeof catalogue === 'string' ? catalogue : JSON.stringify(catalogue));
    const picture = sharp({ create: { width: 8, height: 8, channels: 3, background: '#000' } });
    await picture.clone().jpeg().toFile(at('image-masters/main.jpg'));
    await picture.clone().jpeg().toFile(at('image-masters/side.jpg'));
    writeFileSync(at('public/images/products/unlisted.jpg'), '');
    writeFileSync(at('public/og/gone.jpg'), '');
    const has = (file: string) => existsSync(join(root, file));
    const run = (...args: string[]) =>
      spawnSync(process.execPath, [join(root, 'scripts/optimize-images.mjs'), ...args], { encoding: 'utf8', timeout: 60000 });
    const oldFilesKept = () => has('public/images/products/unlisted.jpg') && has('public/og/gone.jpg');
    return { has, run, oldFilesKept };
  }

  test('a normal run makes the pictures, deletes nothing and says how to delete', async () => {
    const { has, run, oldFilesKept } = await shop([piece()]);
    const r = run();
    expect(r.status, r.stderr).toBe(0);
    for (const f of ['main.jpg', 'main.webp', 'side.jpg', 'side.webp']) expect(has(`public/images/products/${f}`), f).toBe(true);
    expect(has('public/og/piece.jpg')).toBe(true);
    expect(has('public/og/side.jpg')).toBe(false);
    expect(oldFilesKept()).toBe(true);
    expect(r.stdout).toContain('public/images/products/unlisted.jpg');
    expect(r.stdout).toContain('public/og/gone.jpg');
    expect(r.stdout).toContain('Nothing was deleted. To delete these files, run: npm run optimize -- --prune');
  }, 60000);

  test('--prune deletes what no product uses', async () => {
    const { has, run } = await shop([piece()]);
    const r = run('--prune');
    expect(r.status, r.stderr).toBe(0);
    expect(has('public/images/products/unlisted.jpg')).toBe(false);
    expect(has('public/og/gone.jpg')).toBe(false);
    for (const f of ['main.jpg', 'main.webp', 'side.jpg', 'side.webp']) expect(has(`public/images/products/${f}`), f).toBe(true);
    expect(has('public/og/default.jpg')).toBe(true);
  }, 60000);

  test('--prune deletes nothing while the product file has a mistake, and says which', async () => {
    const { run, oldFilesKept } = await shop([piece({ price: '100' })]);
    const r = run('--prune');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Nothing was deleted. Fix these mistakes in products.json first');
    expect(r.stderr).toContain('piece: price: "100"');
    expect(oldFilesKept()).toBe(true);
  }, 60000);

  test('a key written twice also stops --prune', async () => {
    const twice = JSON.stringify([piece()]).replace('"price":100', '"price":100,"price":100');
    const { run, oldFilesKept } = await shop(twice);
    expect(run('--prune').status).toBe(1);
    expect(oldFilesKept()).toBe(true);
  }, 60000);

  test('a broken file stops the script with a plain line, and nothing is deleted', async () => {
    const { run, oldFilesKept } = await shop('[{"slug":"piece",}]');
    const r = run('--prune');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('products.json, line 1, in product "piece": remove the comma');
    expect(r.stderr).not.toContain('SyntaxError');
    expect(oldFilesKept()).toBe(true);
  }, 60000);

  test('a photo that is listed but not there is called out before anything is deleted', async () => {
    const { run } = await shop([piece({ images: ['sdie.jpg'] })]);
    const r = run();
    expect(r.stdout).toContain('Some listed photos are not in the folder (sdie.jpg). Check those names before you delete anything.');
  }, 60000);
});
