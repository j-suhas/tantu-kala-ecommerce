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
  'bhaiya-bhabhi-rakhi-set': ['br', '11c011e413f01ff9 3ffc7efe7e3ffc3f fc7ffe3efc3cfef8 fff01ff019f01db0'],
  'blossom-duo-rakhi-peach-pink': ['br', 'ffc7ff00fe18fe11 fb83ffc7ffffff7f fc3f0000000cfeff ffffffffffffffff'],
  'crescent-evil-eye-rakhi-navy': ['br', 'ffffffffffffffdf e7f7e7f7ffff0000 0000e43fc431c3c1 f04ff227f627ff77'],
  'evil-eye-flower-rakhi-blue': ['br', 'ff00fe00fe08fe20 7f003f800fc00e60 1e387e1f3f383ff9 7fc37fcf1fffffff'],
  'evil-eye-star-rakhi-yellow': ['br', '387ff0ffe0728380 07c000700e0f0bdc 4fe07fc0e0000000 8001c003601e303c'],
  'flower-rakhi-red-mustard': ['br', '0000000000000001 1007fe0ff83cc0ff 07f81e40e1000130 7ffffffbffeffff7'],
  'moti-bracelet-rakhi-forest-green': ['br', 'c1e000d000610060 05fc03ff03ff878f fc3efdfcfff8fff8 7bf8fdf8fdfcf3fe'],
  'moti-bracelet-rakhi-mint-green': ['br', '000700ff07ff00ff 001f007f03bf011f 001f007f003f003f 003f001f001d0003'],
  'moti-bracelet-rakhi-terracotta': ['br', 'c1e000f000610061 05ff03ff03ffc78f fe3ffdfefffcfffc cffcc7f887fc83fe'],
  'pastel-flower-rakhi-blue': [[1065.5, 772], '01ff01ff01ff01ff 01ff01ff01ff1dff 003f007f01ff007f 007f003f001f001f'],
  'pearl-shell-rakhi': ['br', '93c03fe0fe18f0f8 87c01fe07f80ffc0 ffeff800f2007600 64006800f800c000'],
  'rosebud-duo-rakhi-pink-mauve': ['br', '000000000001dfff 83e380c180e0c3ff fe3fe4033c00ffff ffffffffffffffff'],
  'shankh-leaf-rakhi-deep-green': ['br', '887f407fc07f00ff 07ff0ffffffefc3c c8033e0f7ffffffc fff8ffe0ff98ff84'],
  'triple-shankh-blossom-rakhi-pink': ['br', '003f007f01ff03ff 00ff01ff00ff03ff 07ff01ff00ff007f 00ff00ff007f007f'],
  'vitthal-rakhumai-rakhi-set': ['tr', 'd3e188e087f087f9 c67fc61ffe3fff7f fffffc00980ffc1f 3ffc3ff81ff04bf1'],
  'warkari-tilak-rakhi-yellow': ['br', 'f001f801f800f000 8440c000fb80fff6 c380c180c000c001 f007feb49bdc0348'],
};
/** 16 x 16 grey thumbnail, one bit per square: brighter or darker than the picture's average. The marks above are
 *  written in groups of 16 so they read as picture marks and check:pii does not take them for a secret token. */
async function fingerprint(file) {
  const px = await sharp(file).resize(16, 16, { fit: 'fill' }).grayscale().raw().toBuffer();
  const mean = px.reduce((a, b) => a + b, 0) / px.length;
  return [...px].map((v) => (v > mean ? '1' : '0')).join('');
}
// A re-export of a picture differs in up to 13 of the 256 squares; two different product photos in 27 or more.
const samePicture = async (file, hex) => {
  const was = BigInt(`0x${hex.replaceAll(' ', '')}`).toString(2).padStart(256, '0');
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
