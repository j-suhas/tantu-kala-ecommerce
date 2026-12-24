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
// The 16 photos PH-1 cleaned, each with a coarse fingerprint of that picture. The tight limit at the old sparkle
// position holds for as long as the file still shows that picture (a re-export, or the unclean original coming
// back). A new photograph under the same name is judged like any new photo, so replacing a photo is safe.
const CLEANED = {
  'bhaiya-bhabhi-rakhi-set': ['br', '11c011e413f01ff93ffc7efe7e3ffc3ffc7ffe3efc3cfef8fff01ff019f01db0'],
  'blossom-duo-rakhi-peach-pink': ['br', 'ffc7ff00fe18fe11fb83ffc7ffffff7ffc3f0000000cfeffffffffffffffffff'],
  'crescent-evil-eye-rakhi-navy': ['br', 'ffffffffffffffdfe7f7e7f7ffff00000000e43fc431c3c1f04ff227f627ff77'],
  'evil-eye-flower-rakhi-blue': ['br', 'ff00fe00fe08fe207f003f800fc00e601e387e1f3f383ff97fc37fcf1fffffff'],
  'evil-eye-star-rakhi-yellow': ['br', '387ff0ffe072838007c000700e0f0bdc4fe07fc0e00000008001c003601e303c'],
  'flower-rakhi-red-mustard': ['br', '00000000000000011007fe0ff83cc0ff07f81e40e10001307ffffffbffeffff7'],
  'moti-bracelet-rakhi-forest-green': ['br', 'c1e000d00061006005fc03ff03ff878ffc3efdfcfff8fff87bf8fdf8fdfcf3fe'],
  'moti-bracelet-rakhi-mint-green': ['br', '000700ff07ff00ff001f007f03bf011f001f007f003f003f003f001f001d0003'],
  'moti-bracelet-rakhi-terracotta': ['br', 'c1e000f00061006105ff03ff03ffc78ffe3ffdfefffcfffccffcc7f887fc83fe'],
  'pastel-flower-rakhi-blue': [[1065.5, 772], '01ff01ff01ff01ff01ff01ff01ff1dff003f007f01ff007f007f003f001f001f'],
  'pearl-shell-rakhi': ['br', '93c03fe0fe18f0f887c01fe07f80ffc0ffeff800f200760064006800f800c000'],
  'rosebud-duo-rakhi-pink-mauve': ['br', '000000000001dfff83e380c180e0c3fffe3fe4033c00ffffffffffffffffffff'],
  'shankh-leaf-rakhi-deep-green': ['br', '887f407fc07f00ff07ff0ffffffefc3cc8033e0f7ffffffcfff8ffe0ff98ff84'],
  'triple-shankh-blossom-rakhi-pink': ['br', '003f007f01ff03ff00ff01ff00ff03ff07ff01ff00ff007f00ff00ff007f007f'],
  'vitthal-rakhumai-rakhi-set': ['tr', 'd3e188e087f087f9c67fc61ffe3fff7ffffffc00980ffc1f3ffc3ff81ff04bf1'],
  'warkari-tilak-rakhi-yellow': ['br', 'f001f801f800f0008440c000fb80fff6c380c180c000c001f007feb49bdc0348'],
};
/** 16 x 16 grey thumbnail, one bit per square: brighter or darker than the picture's average. */
async function fingerprint(file) {
  const px = await sharp(file).resize(16, 16, { fit: 'fill' }).grayscale().raw().toBuffer();
  const mean = px.reduce((a, b) => a + b, 0) / px.length;
  return [...px].map((v) => (v > mean ? '1' : '0')).join('');
}
// A re-export of a picture differs in up to 13 of the 256 squares; two different product photos in 27 or more.
const samePicture = async (file, hex) => {
  const was = BigInt(`0x${hex}`).toString(2).padStart(256, '0');
  return [...(await fingerprint(file))].filter((bit, i) => bit !== was[i]).length <= 20;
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
      const why = 'this photo seems to carry the star mark of an AI image tool: use a photo without it';
      const cleaned = n in CLEANED && (await samePicture(file, CLEANED[n][1]));
      if (cleaned) expect(Math.abs(await edge(file, CLEANED[n][0])), why).toBeLessThan(4);
      else for (const corner of ['br', 'tr']) expect(await edge(file, corner), why).toBeLessThan(12);
    });
  }
});
