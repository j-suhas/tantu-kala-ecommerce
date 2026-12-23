// CONTENT-FW: `npm run optimize` must never delete a gallery photo listed in `images`.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { isStaleImage, planImages } from '../../scripts/image-plan.mjs';

// The real script, copied into a throwaway folder with made-up pictures. The folder sits under
// node_modules/.cache so the copy still finds `sharp`; the real folders are never touched.
test('the script makes and keeps gallery photos, and only `image` gets a share picture', async () => {
  const cache = resolve('node_modules/.cache');
  mkdirSync(cache, { recursive: true });
  const root = mkdtempSync(join(cache, 'optimize-'));
  try {
    const at = (file: string) => {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      return join(root, file);
    };
    for (const f of ['scripts/optimize-images.mjs', 'scripts/image-plan.mjs']) copyFileSync(f, at(f));
    writeFileSync(at('src/data/products.json'), JSON.stringify([{ slug: 'piece', image: 'main.jpg', images: ['side.jpg'] }]));
    const picture = sharp({ create: { width: 8, height: 8, channels: 3, background: '#000' } });
    await picture.clone().jpeg().toFile(at('image-masters/main.jpg'));
    await picture.clone().jpeg().toFile(at('image-masters/side.jpg'));
    writeFileSync(at('public/images/products/unlisted.jpg'), '');

    const r = spawnSync(process.execPath, [join(root, 'scripts/optimize-images.mjs')], { encoding: 'utf8', timeout: 60000 });
    expect(r.status, r.stderr).toBe(0);
    const has = (file: string) => existsSync(join(root, file));
    for (const f of ['main.jpg', 'main.webp', 'side.jpg', 'side.webp']) expect(has(`public/images/products/${f}`), f).toBe(true);
    expect(has('public/images/products/unlisted.jpg')).toBe(false);
    expect(has('public/og/piece.jpg')).toBe(true);
    expect(has('public/og/side.jpg')).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 60000);

const products = [
  { slug: 'a', image: 'a.jpg', images: ['a-side.jpg', 'a-back.png', 'a.jpg'] },
  { slug: 'b', image: 'b.jpg', images: null },
  { slug: 'c', image: 'c.jpg' },
];

describe('which pictures stay', () => {
  const plan = planImages(products);

  test('every photo of a product, with its jpg and webp', () => {
    for (const f of ['a.jpg', 'a.webp', 'a-side.jpg', 'a-side.webp', 'a-back.png', 'a-back.jpg', 'a-back.webp', 'b.webp', 'c.jpg']) {
      expect(isStaleImage(f, plan), f).toBe(false);
    }
  });
  test('files no product lists go', () => {
    for (const f of ['old.jpg', 'old.webp', 'old.jpeg', 'old.png', 'b.png']) expect(isStaleImage(f, plan), f).toBe(true);
    expect(isStaleImage('notes.txt', plan)).toBe(false);
  });
  test('each photo is made once per product, and only `image` makes the share picture', () => {
    expect(plan.jobs).toEqual([
      { slug: 'a', base: 'a', share: true },
      { slug: 'a', base: 'a-side', share: false },
      { slug: 'a', base: 'a-back', share: false },
      { slug: 'b', base: 'b', share: true },
      { slug: 'c', base: 'c', share: true },
    ]);
    expect([...plan.keepOg].sort()).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  });
  test('a slip in the file never deletes a listed photo', () => {
    const slipped = planImages([{ image: 'no-slug.jpg' }, { slug: 'd', images: 'typed-as-text.jpg' }, null]);
    expect(isStaleImage('no-slug.jpg', slipped)).toBe(false);
    expect(isStaleImage('typed-as-text.jpg', slipped)).toBe(false);
  });
});
