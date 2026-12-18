// Cut a tall full-page screenshot into viewport-sized tiles so they can be read. node tile.mjs <png> <tileHeight> [maxTiles]
import sharp from 'sharp';
const [f, h, max] = [process.argv[2], Number(process.argv[3] || 900), Number(process.argv[4] || 20)];
const meta = await sharp(f).metadata();
let i = 0;
for (let y = 0; y < meta.height && i < max; y += h, i++) {
  const hh = Math.min(h, meta.height - y);
  await sharp(f).extract({ left: 0, top: y, width: meta.width, height: hh }).toFile(f.replace('.png', `.t${i}.png`));
}
console.log(meta.width, meta.height, i, 'tiles');
