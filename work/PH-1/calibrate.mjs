// PH-1: measure the sparkle's see-through level and edge softness on photos with a flat background.
// Read-only. Prints the fitted model to paste into clean.mjs (MODEL).
import sharp from 'sharp';
const srcDir = process.argv[2] ?? 'public/images/products';
const names = process.argv.slice(3);
const d23 = (dx, dy, R) => Math.pow(Math.abs(dx) / R, 2 / 3) + Math.pow(Math.abs(dy) / R, 2 / 3);
const results = [];
for (const name of names) {
  const { data, info } = await sharp(`${srcDir}/${name}.jpg`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const at = (x, y, c) => data[(y * W + x) * 3 + c];
  // 1. coarse centre: maximise inside-minus-ring brightness near the nominal position
  let best = { s: -1e9 };
  for (let cy = H - 126; cy <= H - 114; cy++) for (let cx = W - 127; cx <= W - 115; cx++) {
    let a = 0, na = 0, b = 0, nb = 0;
    for (let dy = -45; dy <= 45; dy++) for (let dx = -45; dx <= 45; dx++) { const d = d23(dx, dy, 25); const v = at(cx + dx, cy + dy, 0) + at(cx + dx, cy + dy, 1) + at(cx + dx, cy + dy, 2); if (d < 0.8) { a += v; na++; } else if (d > 1.5 && d < 2.6) { b += v; nb++; } }
    const s = a / na - b / nb; if (s > best.s) best = { s, cx, cy };
  }
  // 2. background per channel = median of the ring
  const B = [0, 1, 2].map((c) => { const v = []; for (let dy = -50; dy <= 50; dy++) for (let dx = -50; dx <= 50; dx++) { const d = d23(dx, dy, 25); if (d > 1.7 && d < 2.8) v.push(at(best.cx + dx, best.cy + dy, c)); } v.sort((p, q) => p - q); return v[v.length >> 1]; });
  // 3. grid fit of alpha(d) = a0 * clamp((1 + w/2 - d)/w, 0, 1)
  let fit = { e: 1e18 };
  for (let R = 22; R <= 30; R += 0.5) for (let w = 0.08; w <= 1.0; w += 0.08) for (let a0 = 0.15; a0 <= 0.7; a0 += 0.025) {
    let e = 0;
    for (let dy = -34; dy <= 34; dy++) for (let dx = -34; dx <= 34; dx++) {
      const d = d23(dx, dy, R); const a = a0 * Math.max(0, Math.min(1, (1 + w / 2 - d) / w));
      for (let c = 0; c < 3; c++) { const pred = B[c] * (1 - a) + 255 * a; const diff = at(best.cx + dx, best.cy + dy, c) - pred; e += diff * diff; }
    }
    if (e < fit.e) fit = { e, R, w, a0 };
  }
  results.push({ name, centre: [best.cx, best.cy], bg: B, ...fit, rms: +Math.sqrt(fit.e / (69 * 69 * 3)).toFixed(2) });
}
console.log(JSON.stringify(results, null, 1));
