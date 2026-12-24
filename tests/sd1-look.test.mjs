// tk-test-look, SD-1. Each test is it.fails: the fault is real today and is fixed after this
// shakedown (photos need the owner; copy is rewritten with the R1 pages). Drop `.fails` once fixed.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p) => readFileSync(p, 'utf8');
const imageDir = 'public/images/products';

// First 16 hex characters of SHA-256 of the files seen with a generator mark (jpg and webp).
const MARKED = new Set(
  `2e7e0417a4c72be1 2bfec43e3fe454e3 e38b98c9cba0a7fd fcd790b45086b798 655f00aa59cc49fe
   26395ae8123602ca 409e26e88b029665 2377c1f27f851331 9590b39ace65da54 12310e87faf42614
   243977192b889246 9c12fff85a1bbcce f317fc4db5cda0ce 9b8303ecf63f57b9 84f17ac576e4842d
   ae5ada02e891dece d2e3e177e5b7c3d5 17b8d68265f1c98d 337012fc28eeb003 db3fe49447a3a9bf
   232cfa6ed9b303f9 88124da82f775b29 d24737ba9f864527 d22318eb2915d2a5 a11ebfa18ed7b21c
   dc3cf44c3dad6714 1d7ea68a62b6d472 edf46aec0ceb16ac`.split(/\s+/),
);

describe('SD-1 look findings', () => {
  // Fixed by PH-1 (18 Dec): the marks were taken off the photos (the owner approved a clean-up, D-103).
  it('L1 no shipped product photo carries an image-generator mark', () => {
    const bad = readdirSync(imageDir).filter((f) =>
      MARKED.has(createHash('sha256').update(readFileSync(`${imageDir}/${f}`)).digest('hex').slice(0, 16)),
    );
    expect(bad).toEqual([]);
  });

  // Fixed with the R1 page redesign.
  it('L2 pages do not carry last August Raksha Bandhan ordering copy', () => {
    expect(read('src/pages/shipping-returns.astro')).not.toMatch(/please order by/i);
    expect(read('src/pages/about.astro')).not.toMatch(/This Raksha Bandhan we're making/);
  });

  // Waits on IN-35.
  it.fails('L3 no dispatch, delivery or reply times the owner has not given (IN-35)', () => {
    expect(read('src/pages/shipping-returns.astro')).not.toMatch(/within 2 working days|5–9 days/);
    expect(read('src/pages/cart.astro')).not.toMatch(/within a few hours/);
  });

  // Needs the owner to say what is in the set. Product text is the owner's (D-133): while that is unanswered this
  // shows as skipped, and rewriting or removing the set never turns the build red.
  const set = JSON.parse(read('src/data/products.json')).find((p) => p.slug === 'bhaiya-bhabhi-rakhi-set');
  const why = !set ? 'no such set' : /Lumba-inspired or matching/.test(set.description ?? '') ? 'the owner has not said yet' : '';
  it.skipIf(why)(`L4 Bhaiya Bhabhi set says what the bhabhi piece actually is${why && ` (skipped: ${why})`}`, () => {
    expect(set.description).not.toMatch(/Lumba-inspired or matching/);
  });
});
