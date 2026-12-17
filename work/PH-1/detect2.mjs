// PH-1 detector 2: a real overlay is brighter just INSIDE its edge than just OUTSIDE it, all the way round
// (all four quadrants). An object or a flower is not. Read-only. Prints the best candidate per photo and
// writes a contact sheet of the candidate corners to argument 1.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [, , outDir, srcDir = 'public/images/products'] = process.argv;
fs.mkdirSync(outDir, { recursive: true });

const R = 24;
// points along the astroid edge with outward normals
const pts = [];
for (let i = 0; i < 160; i++) {
  const t = (i / 160) * 2 * Math.PI;
  if (Math.abs(Math.sin(2 * t)) < 0.06) continue; // skip the sharp tips
  const x = R * Math.pow(Math.cos(t), 3), y = R * Math.pow(Math.sin(t), 3);
  // gradient of |x|^(2/3)+|y|^(2/3) = 1 gives the normal direction
  let nx = Math.sign(x) * Math.pow(Math.abs(x), -1 / 3), ny = Math.sign(y) * Math.pow(Math.abs(y), -1 / 3);
  const L = Math.hypot(nx, ny); nx /= L; ny /= L;
  pts.push({ ix: x - 3 * nx, iy: y - 3 * ny, ox: x + 3 * nx, oy: y + 3 * ny, q: (x >= 0 ? 0 : 1) + (y >= 0 ? 0 : 2) });
}
const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.jpg')).sort();
const out = [];
const tiles = [];
for (const f of files) {
  const { data, info } = await sharp(path.join(srcDir, f)).removeAlpha().greyscale().blur(0.8).raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const at = (x, y) => data[Math.round(y) * W + Math.round(x)];
  const cands = [];
  for (let y = 40; y < H - 40; y += 3) for (let x = Math.round(W / 2); x < W - 40; x += 3) {
    const pos = [0, 0, 0, 0], cnt = [0, 0, 0, 0]; let sum = 0;
    for (const p of pts) {
      const d = at(x + p.ix, y + p.iy) - at(x + p.ox, y + p.oy);
      cnt[p.q]++; if (d >= 2 && d <= 90) pos[p.q]++; sum += d;
    }
    const frac = Math.min(...pos.map((v, i) => v / cnt[i]));
    if (frac > 0.72) cands.push({ x, y, frac, mean: sum / pts.length });
  }
  // refine the best coarse hit at 1 px
  cands.sort((a, b) => b.frac - a.frac || b.mean - a.mean);
  let best = cands[0] ?? null;
  if (best) {
    let b2 = { ...best, frac: -1 };
    for (let y = best.y - 3; y <= best.y + 3; y++) for (let x = best.x - 3; x <= best.x + 3; x++) {
      const pos = [0, 0, 0, 0], cnt = [0, 0, 0, 0]; let sum = 0;
      for (const p of pts) { const d = at(x + p.ix, y + p.iy) - at(x + p.ox, y + p.oy); cnt[p.q]++; if (d >= 2 && d <= 90) pos[p.q]++; sum += d; }
      const frac = Math.min(...pos.map((v, i) => v / cnt[i]));
      if (frac > b2.frac || (frac === b2.frac && sum / pts.length > b2.mean)) b2 = { x, y, frac, mean: sum / pts.length };
    }
    best = b2;
  }
  out.push({ f, W, H, hit: best && { x: best.x, y: best.y, fromRight: W - best.x, fromBottom: H - best.y, frac: +best.frac.toFixed(2), mean: +best.mean.toFixed(1) }, others: cands.length });
  const cx = best ? best.x : W - 120, cy = best ? best.y : H - 120, half = 60;
  const left = Math.max(0, Math.min(W - 2 * half, cx - half)), top = Math.max(0, Math.min(H - 2 * half, cy - half));
  tiles.push(await sharp(path.join(srcDir, f)).extract({ left, top, width: 2 * half, height: 2 * half }).resize(240, 240, { kernel: 'lanczos3' }).toBuffer());
}
fs.writeFileSync(path.join(outDir, 'detect2.json'), JSON.stringify(out, null, 1));
const cols = 7;
await sharp({ create: { width: cols * 240, height: Math.ceil(tiles.length / cols) * 240, channels: 3, background: '#ff00ff' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * 240, top: Math.floor(i / cols) * 240 }))).jpeg({ quality: 88 }).toFile(path.join(outDir, 'corners2.jpg'));
console.log(out.map((r, i) => `${String(i + 1).padStart(2)} ${r.f.padEnd(46)} ${r.W}x${r.H} ` + (r.hit ? `x ${r.hit.x} y ${r.hit.y} (fromRight ${r.hit.fromRight}, fromBottom ${r.hit.fromBottom}) frac ${r.hit.frac} mean ${r.hit.mean} n ${r.others}` : 'none')).join('\n'));
