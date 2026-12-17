// PH-1: a guard for KNOWN positions, not a detector: a new photo with a sparkle somewhere else, or a faint one
// on light cloth, would pass. Clean the photo with work/PH-1/clean.mjs and add it to CLEANED.
// PH-1: no AI sparkle (the four-point star an image tool adds) may come back on a product photo.
// The sparkle sat 120.5 px from the bottom-right corner (top-right on one photo). We measure how much
// brighter the inside of the star outline is than just outside it, all the way round. Marked photos scored
// 28 to 51 (faint ones 6 to 14); a clean photo scores about 0 (cloth and wood texture give a few points).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const DIR = 'public/images/products';
// the 16 photos PH-1 cleaned: held to a tight limit at the old sparkle position
const CLEANED = {
  'bhaiya-bhabhi-rakhi-set': 'br', 'blossom-duo-rakhi-peach-pink': 'br', 'crescent-evil-eye-rakhi-navy': 'br',
  'evil-eye-flower-rakhi-blue': 'br', 'evil-eye-star-rakhi-yellow': 'br', 'flower-rakhi-red-mustard': 'br',
  'moti-bracelet-rakhi-forest-green': 'br', 'moti-bracelet-rakhi-mint-green': 'br', 'moti-bracelet-rakhi-terracotta': 'br',
  'pastel-flower-rakhi-blue': [1065.5, 772], 'pearl-shell-rakhi': 'br', 'rosebud-duo-rakhi-pink-mauve': 'br',
  'shankh-leaf-rakhi-deep-green': 'br', 'triple-shankh-blossom-rakhi-pink': 'br', 'vitthal-rakhumai-rakhi-set': 'tr',
  'warkari-tilak-rakhi-yellow': 'br',
};
const R = 24, pts = [];
for (let i = 0; i < 200; i++) {
  const t = (i / 200) * 2 * Math.PI;
  if (Math.abs(Math.sin(2 * t)) < 0.08) continue;
  const x = R * Math.cos(t) ** 3, y = R * Math.sin(t) ** 3;
  let nx = Math.sign(x) * Math.abs(x) ** (-1 / 3), ny = Math.sign(y) * Math.abs(y) ** (-1 / 3);
  const L = Math.hypot(nx, ny); nx /= L; ny /= L;
  pts.push([x - 2.5 * nx, y - 2.5 * ny, x + 2.5 * nx, y + 2.5 * ny]);
}
async function edge(file, where) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const [cx, cy] = Array.isArray(where) ? where : [W - 120.5, where === 'tr' ? 119.5 : H - 120.5];
  const lum = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 3; return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; };
  let s = 0; for (const [a, b, c, d] of pts) s += lum(cx + a, cy + b) - lum(cx + c, cy + d);
  return s / pts.length;
}

describe('product photos carry no AI sparkle', () => {
  const names = fs.readdirSync(DIR).filter((f) => f.endsWith('.jpg')).map((f) => f.replace(/\.jpg$/, '')).sort();
  for (const n of names) for (const ext of ['jpg', 'webp']) {
    it(`${n}.${ext}`, async () => {
      const file = path.join(DIR, `${n}.${ext}`);
      if (n in CLEANED) expect(Math.abs(await edge(file, CLEANED[n]))).toBeLessThan(4);
      else { expect(await edge(file, 'br')).toBeLessThan(12); expect(await edge(file, 'tr')).toBeLessThan(12); }
    });
  }
});
