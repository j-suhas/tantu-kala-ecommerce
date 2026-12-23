// PH-1 check: how much of the old sparkle's edge is left in each photo? Prints the edge contrast (inside the
// sparkle outline minus just outside it, averaged all round) at the four standard corner positions, plus the
// one photo whose sparkle sat elsewhere. Marked photos scored 28 to 51 (faint ones 6 to 14); clean ones score
// about 0, give or take the cloth texture.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const dir = process.argv[2] ?? 'public/images/products';
const SPECIAL = { 'pastel-flower-rakhi-blue': [[1065.5, 772]] };
const R = 24, pts = [];
for (let i = 0; i < 200; i++) { const t = (i / 200) * 2 * Math.PI; if (Math.abs(Math.sin(2 * t)) < 0.08) continue; const x = R * Math.cos(t) ** 3, y = R * Math.sin(t) ** 3; let nx = Math.sign(x) * Math.abs(x) ** (-1 / 3), ny = Math.sign(y) * Math.abs(y) ** (-1 / 3); const L = Math.hypot(nx, ny); nx /= L; ny /= L; pts.push([x - 2.5 * nx, y - 2.5 * ny, x + 2.5 * nx, y + 2.5 * ny]); }
export async function sparkleScores(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const lum = (x, y) => { x = Math.round(x); y = Math.round(y); const i = (y * W + x) * 3; return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; };
  const score = (cx, cy) => { let s = 0; for (const [a, b, c, d] of pts) s += lum(cx + a, cy + b) - lum(cx + c, cy + d); return s / pts.length; };
  const name = path.basename(file).replace(/\.(jpg|webp)$/, '');
  const centres = [[W - 120.5, H - 120.5], [W - 120.5, 119.5], [119.5, 119.5], [119.5, H - 120.5], ...(SPECIAL[name] ?? [])];
  return centres.map(([x, y]) => +score(x, y).toFixed(1));
}
if (process.argv[1] && process.argv[1].endsWith('measure-marks.mjs')) {
  for (const f of fs.readdirSync(dir).filter((f) => /\.(jpg|webp)$/.test(f)).sort()) {
    const sc = await sparkleScores(path.join(dir, f));
    console.log(f.padEnd(52), sc.join('  '), Math.max(...sc) > 8 ? '  <-- mark?' : '');
  }
}
