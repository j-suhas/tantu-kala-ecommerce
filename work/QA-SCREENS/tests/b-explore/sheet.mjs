import sharp from 'sharp';
const [out, h, ...files] = process.argv.slice(2);
const H = Number(h); const imgs = [];
for (const f of files) { const b = await sharp(f).resize({ height: H }).png().toBuffer({ resolveWithObject: true }); imgs.push({ b: b.data, w: b.info.width }); }
let x = 0; const comp = imgs.map((i) => { const c = { input: i.b, left: x, top: 0 }; x += i.w + 12; return c; });
await sharp({ create: { width: x, height: H, channels: 3, background: '#888' } }).composite(comp).png().toFile(out);
