// Does a font file draw U+20B9? Loads the file as a FontFace and compares canvas width with the fallback alone.
// Usage: node work/F-3/rupee-in-font.mjs
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const files = ['fraunces-normal-latin-ext', 'karla-normal-latin-ext', 'fraunces-normal-latin', 'karla-normal-latin'];
const b = await chromium.launch();
const p = await b.newPage();
await p.setContent('<canvas id=c></canvas>');
for (const f of files) {
  const b64 = readFileSync(`public/fonts/${f}.woff2`).toString('base64');
  const r = await p.evaluate(async ([b64, f]) => {
    const buf = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
    const face = new FontFace('Probe' + f, buf);
    await face.load();
    document.fonts.add(face);
    const ctx = document.getElementById('c').getContext('2d');
    const w = (font, ch) => { ctx.font = font; return ctx.measureText(ch).width; };
    // If the probe font draws the sign, both fallback stacks give the same width as each other.
    const a = w(`40px "Probe${f}", serif`, '₹');
    const c = w(`40px "Probe${f}", monospace`, '₹');
    return { withProbeSerif: a, withProbeMono: c, drawsRupee: Math.abs(a - c) < 0.01 };
  }, [b64, f]);
  console.log(f, JSON.stringify(r));
}
await b.close();
