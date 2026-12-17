// PH-1: find the four-point sparkle (an AI-tool mark) near the bottom-right corner of each photo.
// Read-only: writes a score table and a contact sheet to the folder given as argument 1. Never edits a photo.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [, , outDir, srcDir = 'public/images/products'] = process.argv;
fs.mkdirSync(outDir, { recursive: true });

const R = 24; // star radius in px, from the first photo
const astro = (dx, dy, r) => Math.pow(Math.abs(dx) / r, 2 / 3) + Math.pow(Math.abs(dy) / r, 2 / 3) <= 1;
const inner = [];
const ring = [];
for (let dy = -50; dy <= 50; dy++) for (let dx = -50; dx <= 50; dx++) {
  if (astro(dx, dy, R)) inner.push([dx, dy]);
  else if (!astro(dx, dy, R + 10) && Math.hypot(dx, dy) < 46) ring.push([dx, dy]);
}

const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.jpg')).sort();
const rows = [];
const tiles = [];
for (const f of files) {
  const { data, info } = await sharp(path.join(srcDir, f)).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const at = (x, y) => data[y * W + x];
  let best = { s: -1e9, x: 0, y: 0 };
  for (let y = H - 230; y <= H - 70; y += 2) for (let x = W - 230; x <= W - 70; x += 2) {
    let a = 0; for (const [dx, dy] of inner) a += at(x + dx, y + dy);
    let b = 0; for (const [dx, dy] of ring) b += at(x + dx, y + dy);
    const s = a / inner.length - b / ring.length;
    if (s > best.s) best = { s, x, y };
  }
  rows.push({ f, W, H, x: best.x, y: best.y, fromRight: W - best.x, fromBottom: H - best.y, score: +best.s.toFixed(1) });
  const half = 60;
  const left = Math.max(0, Math.min(W - 2 * half, best.x - half)), top = Math.max(0, Math.min(H - 2 * half, best.y - half));
  const crop = await sharp(path.join(srcDir, f)).extract({ left, top, width: 2 * half, height: 2 * half }).resize(240, 240, { kernel: 'lanczos3' }).toBuffer();
  tiles.push({ input: crop, f, score: best.s });
}
fs.writeFileSync(path.join(outDir, 'detect.json'), JSON.stringify(rows, null, 1));
const cols = 7, tw = 240, th = 240;
const sheet = sharp({ create: { width: cols * tw, height: Math.ceil(tiles.length / cols) * th, channels: 3, background: '#ff00ff' } })
  .composite(tiles.map((t, i) => ({ input: t.input, left: (i % cols) * tw, top: Math.floor(i / cols) * th })));
await sheet.jpeg({ quality: 88 }).toFile(path.join(outDir, 'corners.jpg'));
console.log(rows.map((r) => `${String(files.indexOf(r.f) + 1).padStart(2)} ${r.f.padEnd(44)} ${r.W}x${r.H} fromRight ${String(r.fromRight).padStart(3)} fromBottom ${String(r.fromBottom).padStart(3)} score ${r.score}`).join('\n'));
