// PH-1 viewing aid (read-only): 1:1 crops of each photo's four corners with a grid labelled in px from the
// edge, contrast-boosted so faint marks show. Usage: node view.mjs <outDir> <corner: br|tr|bl|tl> [size=330]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [, , outDir, corner = 'br', sizeS = '330'] = process.argv;
const S = +sizeS, srcDir = 'public/images/products';
fs.mkdirSync(outDir, { recursive: true });
const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.jpg')).sort();
const tiles = [];
for (const [i, f] of files.entries()) {
  const m = await sharp(path.join(srcDir, f)).metadata();
  const left = corner.endsWith('r') ? m.width - S : 0, top = corner.startsWith('b') ? m.height - S : 0;
  const base = await sharp(path.join(srcDir, f)).extract({ left, top, width: S, height: S }).clahe({ width: 11, height: 11, maxSlope: 4 }).toBuffer();
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">`;
  for (let d = 60; d < S; d += 60) {
    const x = corner.endsWith('r') ? S - d : d, y = corner.startsWith('b') ? S - d : d;
    svg += `<line x1="${x}" y1="0" x2="${x}" y2="${S}" stroke="#0f0" stroke-opacity=".55"/><line x1="0" y1="${y}" x2="${S}" y2="${y}" stroke="#0f0" stroke-opacity=".55"/>`;
    svg += `<text x="${x + 2}" y="${corner.startsWith('b') ? 12 : S - 4}" font-size="11" fill="#0f0">${d}</text><text x="${corner.endsWith('r') ? 2 : S - 22}" y="${y - 2}" font-size="11" fill="#0f0">${d}</text>`;
  }
  svg += `<rect x="0" y="${S - 15}" width="60" height="15" fill="#000"/><text x="3" y="${S - 4}" font-size="12" fill="#fff">#${i + 1}</text></svg>`;
  tiles.push(await sharp(base).composite([{ input: Buffer.from(svg) }]).toBuffer());
}
const per = 16, cols = 4;
for (let s = 0; s * per < tiles.length; s++) {
  const part = tiles.slice(s * per, (s + 1) * per);
  await sharp({ create: { width: cols * (S + 4), height: Math.ceil(part.length / cols) * (S + 4), channels: 3, background: '#ff00ff' } })
    .composite(part.map((t, i) => ({ input: t, left: (i % cols) * (S + 4), top: Math.floor(i / cols) * (S + 4) })))
    .jpeg({ quality: 85 }).toFile(path.join(outDir, `view-${corner}-${s + 1}.jpg`));
}
console.log('ok', files.length);
