// Makes tests/gs/photos/: JPEGs that real browser engines wrote through the page's own prepare(). Run it from the
// root of the repository: node work/L4-1/e2e-proposed/make-photos.mjs
import { writeFileSync } from 'node:fs';
import { chromium, webkit } from '@playwright/test';
import { build } from 'esbuild';
import sharp from 'sharp';

const { outputFiles } = await build({ entryPoints: ['src/components/request/photos.ts'], bundle: true, write: false, format: 'iife', globalName: 'photos' });
const from = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="3000"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#b5603a"/><stop offset="1" stop-color="#2a6b5a"/></linearGradient></defs><rect width="4000" height="3000" fill="url(#a)"/><circle cx="1500" cy="1300" r="900" fill="#f4efe6"/></svg>')).withExif({ IFD0: { Copyright: 'zebra' } }).jpeg().toBuffer();
const little = await sharp(from).resize(200).jpeg().toBuffer();
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  const page = await browser.newPage();
  await page.addScriptTag({ content: `${outputFiles[0].text};window.photos=photos;` });
  for (const [name, file] of [['large', from], ['little', little]]) {
    const text = await page.evaluate(async (b) => {
      const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
      return (await window.photos.prepare(new Blob([bytes], { type: 'image/jpeg' }))).base64;
    }, file.toString('base64'));
    const out = Buffer.from(text, 'base64');
    writeFileSync(`tests/gs/photos/${engine.name()}-${name}.jpg`, out);
    const parts = [];
    for (let at = 2; out[at + 1] !== 0xda; at += 2 + out.readUInt16BE(at + 2)) parts.push(out[at + 1].toString(16));
    console.log(engine.name(), name, out.length, parts.join(' '), (await sharp(out).metadata()).width);
  }
  await browser.close();
}
