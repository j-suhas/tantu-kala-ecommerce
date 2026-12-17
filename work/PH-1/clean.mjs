// NOTE: the sources are the ORIGINAL photos (see git history of public/images/products). Running this on the already
// cleaned files would clean them twice. Run it with <srcDir> pointing at a folder of originals.
// PH-1: take the four-point AI sparkle (and, on two photos, burned-in text and an arrow) off product photos.
// Works on COPIES: reads <srcDir>, writes <outDir>. Never edits a photo in place.
//   node work/PH-1/clean.mjs <srcDir> <outDir> [name ...]     (no names = every photo in CONFIG)
// Two ways to remove a mark, chosen per photo in CONFIG:
//   unblend: the sparkle is a white overlay with a fixed see-through level, so the original pixel is
//            (pixel - alpha*255) / (1 - alpha). Brings back patterns and edges the sparkle sits on.
//   fill:    rebuild the pixels from the surroundings (smooth fill plus grain from a nearby patch).
// After each photo the script measures what is left (edge contrast of the old sparkle) and how much
// the rest of the picture changed by the re-save (it must be tiny: the product is not touched).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [, , srcDir, outDir, ...only] = process.argv;
fs.mkdirSync(outDir, { recursive: true });

// Sparkle model, fitted on the flat-background photos by `calibrate` below.
const MODEL = JSON.parse(process.env.PH1_MODEL ?? '{"R":25.5,"a0":0.28,"w":0.4}');

// corner: where the sparkle sits (nominal centre is 121 px from the right edge and 120 px from the bottom
// or top edge); method: 'unblend' or 'fill'; extra: other things to remove.
const CONFIG = {
  'bhaiya-bhabhi-rakhi-set': { corner: 'br', method: 'fill' },
  'blossom-duo-rakhi-peach-pink': { corner: 'br', method: 'fill' },
  'evil-eye-flower-rakhi-blue': { corner: 'br', method: 'fill', extra: ['arrow'] },
  'evil-eye-star-rakhi-yellow': { corner: 'br', method: 'fill' },
  'flower-rakhi-red-mustard': { corner: 'br', method: 'fill' },
  'moti-bracelet-rakhi-forest-green': { corner: 'br', method: 'unblend' },
  'moti-bracelet-rakhi-mint-green': { corner: 'br', method: 'fill' },
  'moti-bracelet-rakhi-terracotta': { corner: 'br', method: 'unblend' },
  'pastel-flower-rakhi-blue': { corner: 'br', method: 'fill', centre: [1065.5, 772], pad: 8, extra: ['aitext'] },
  'pearl-shell-rakhi': { corner: 'br', method: 'fill' },
  'shankh-leaf-rakhi-deep-green': { corner: 'br', method: 'fill' },
  'triple-shankh-blossom-rakhi-pink': { corner: 'br', method: 'fill' },
  'vitthal-rakhumai-rakhi-set': { corner: 'tr', method: 'fill', grain: 0.1 },
  'warkari-tilak-rakhi-yellow': { corner: 'br', method: 'unblend' },
  // faint sparkles on light cloth (seen only with boosted contrast; rosebud was also spotted by the SD-1 look tester)
  'crescent-evil-eye-rakhi-navy': { corner: 'br', method: 'fill', grain: 0.5, pad: 5 },
  'rosebud-duo-rakhi-pink-mauve': { corner: 'br', method: 'fill', grain: 0.5, pad: 5 },
};

const d23 = (dx, dy, R) => Math.pow(Math.abs(dx) / R, 2 / 3) + Math.pow(Math.abs(dy) / R, 2 / 3); // < 1 inside the star

// edge points of the star with outward normals (for measuring)
function edgePoints(R) {
  const pts = [];
  for (let i = 0; i < 200; i++) {
    const t = (i / 200) * 2 * Math.PI;
    if (Math.abs(Math.sin(2 * t)) < 0.08) continue;
    const x = R * Math.pow(Math.cos(t), 3), y = R * Math.pow(Math.sin(t), 3);
    let nx = Math.sign(x) * Math.pow(Math.abs(x), -1 / 3), ny = Math.sign(y) * Math.pow(Math.abs(y), -1 / 3);
    const L = Math.hypot(nx, ny); nx /= L; ny /= L;
    pts.push([x - 2.5 * nx, y - 2.5 * ny, x + 2.5 * nx, y + 2.5 * ny]);
  }
  return pts;
}
const lum = (rgb, W, H) => { const g = new Float32Array(W * H); for (let i = 0; i < W * H; i++) g[i] = 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2]; return g; };
const bil = (g, W, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; return (g[y0 * W + x0] * (1 - fx) + g[y0 * W + x0 + 1] * fx) * (1 - fy) + (g[(y0 + 1) * W + x0] * (1 - fx) + g[(y0 + 1) * W + x0 + 1] * fx) * fy; };
function edgeScore(g, W, cx, cy, R, pts = edgePoints(R)) {
  let s = 0; for (const [a, b, c, d] of pts) s += bil(g, W, cx + a, cy + b) - bil(g, W, cx + c, cy + d);
  return s / pts.length;
}
function findCentre(g, W, H, nominal, R) {
  let best = { s: -1e9 };
  for (let r = R - 2; r <= R + 2; r++) { const pts = edgePoints(r);
    for (let y = nominal.y - 6; y <= nominal.y + 6; y += 0.5) for (let x = nominal.x - 6; x <= nominal.x + 6; x += 0.5) {
      const s = edgeScore(g, W, x, y, r, pts); if (s > best.s) best = { s, x, y, R: r };
    } }
  return best;
}

// Gauss-Seidel fill of masked pixels from the unmasked ones around them
function diffuse(rgb, W, box, mask) {
  const { x0, y0, w, h } = box; const val = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) val[(y * w + x) * 3 + c] = rgb[((y0 + y) * W + x0 + x) * 3 + c];
  // start the hole from the mean of its border to speed up convergence
  for (let it = 0; it < 900; it++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (mask[y * w + x])
    for (let c = 0; c < 3; c++) { const i = (y * w + x) * 3 + c; val[i] = (val[i - 3] + val[i + 3] + val[i - w * 3] + val[i + w * 3]) / 4; }
  return val;
}
function blur(a, w, h, r) { // box blur, one channel interleaved-by-3 input handled by caller
  const o = new Float32Array(a.length), t = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * w + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
  return o;
}
function fillRegion(rgb, W, H, box, mask, grainK = 0.85) {
  const { x0, y0, w, h } = box;
  const val = diffuse(rgb, W, box, mask);
  // grain: pick the neighbouring patch whose surroundings look most like the hole's surroundings
  const ring = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (!mask[y * w + x] && (mask[(y - 1) * w + x] || mask[(y + 1) * w + x] || mask[y * w + x - 1] || mask[y * w + x + 1])) ring.push([x, y]);
  let bestOff = null;
  for (const [ox, oy] of [[-w - 4, 0], [w + 4, 0], [0, -h - 4], [0, h + 4], [-w - 4, -h - 4], [w + 4, -h - 4], [-w - 4, h + 4], [w + 4, h + 4], [-w / 2 - 4, 0], [w / 2 + 4, 0], [0, -h / 2 - 4], [0, h / 2 + 4]]) {
    const ax = x0 + Math.round(ox), ay = y0 + Math.round(oy);
    if (ax < 1 || ay < 1 || ax + w >= W - 1 || ay + h >= H - 1) continue;
    let e = 0; for (const [x, y] of ring) for (let c = 0; c < 3; c++) e += Math.abs(rgb[((ay + y) * W + ax + x) * 3 + c] - rgb[((y0 + y) * W + x0 + x) * 3 + c]);
    if (!bestOff || e < bestOff.e) bestOff = { e, ax, ay };
  }
  const out = Buffer.from(rgb);
  for (let c = 0; c < 3; c++) {
    const plane = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) plane[y * w + x] = bestOff ? rgb[((bestOff.ay + y) * W + bestOff.ax + x) * 3 + c] : 0;
    const low = blur(plane, w, h, 3);
    const here = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) here[y * w + x] = rgb[((y0 + y) * W + x0 + x) * 3 + c];
    const lowHere = blur(here, w, h, 3); let ss = 0; for (const [x, y] of ring) ss += (here[y * w + x] - lowHere[y * w + x]) ** 2; const sigma = Math.sqrt(ss / Math.max(1, ring.length)) + 0.5;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
      const g = bestOff ? Math.max(-2.5 * sigma, Math.min(2.5 * sigma, plane[y * w + x] - low[y * w + x])) : 0;
      out[((y0 + y) * W + x0 + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(val[(y * w + x) * 3 + c] + grainK * g)));
    }
  }
  return { out, donor: bestOff };
}

function starMask(cx, cy, R, pad) {
  const half = Math.ceil(R + pad + 3), n = 2 * half + 1, x0 = Math.round(cx) - half, y0 = Math.round(cy) - half;
  const mask = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) mask[y * n + x] = d23(x0 + x - cx, y0 + y - cy, R + pad) <= 1 ? 1 : 0;
  return { box: { x0, y0, w: n, h: n }, mask };
}

function unblend(rgb, W, cx, cy, R, a0, w) {
  // alpha(d) = a0 * clamp((1 + w/2 - d)/w, 0, 1): flat top inside, soft edge, fitted on flat-background photos
  const out = Buffer.from(rgb), half = Math.ceil(R * Math.pow(1 + w / 2, 1.5)) + 2;
  for (let y = Math.round(cy) - half; y <= Math.round(cy) + half; y++) for (let x = Math.round(cx) - half; x <= Math.round(cx) + half; x++) {
    const a = a0 * Math.max(0, Math.min(1, (1 + w / 2 - d23(x - cx, y - cy, R)) / w)); if (a <= 0) continue;
    for (let c = 0; c < 3; c++) { const i = (y * W + x) * 3 + c; out[i] = Math.max(0, Math.min(255, Math.round((rgb[i] - a * 255) / (1 - a)))); }
  }
  return out;
}

// Fit centre, size, strength and softness of the overlay on THIS photo: the right values leave no step across
// the old edge at any distance (1.5, 3 and 5 px), so we minimise the squared step at those distances.
function fitUnblend(data, W, start) {
  const pt = (R) => { const out = []; for (let i = 0; i < 180; i++) { const t = (i / 180) * 2 * Math.PI; if (Math.abs(Math.sin(2 * t)) < 0.1) continue; const x = R * Math.pow(Math.cos(t), 3), y = R * Math.pow(Math.sin(t), 3); let nx = Math.sign(x) * Math.pow(Math.abs(x), -1 / 3), ny = Math.sign(y) * Math.pow(Math.abs(y), -1 / 3); const L = Math.hypot(nx, ny); out.push([x, y, nx / L, ny / L]); } return out; };
  const lumAt = (x, y, p) => { x = Math.round(x); y = Math.round(y); const a = p.a0 * Math.max(0, Math.min(1, (1 + p.w / 2 - d23(x - p.cx, y - p.cy, p.R)) / p.w)); const i = (y * W + x) * 3; return ((0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) - a * 255) / (1 - a); };
  const cost = (p) => { const P = pt(p.R); let tot = 0; for (const o of [1.5, 3, 5]) { let s = 0; for (const [x, y, nx, ny] of P) s += lumAt(p.cx + x - o * nx, p.cy + y - o * ny, p) - lumAt(p.cx + x + o * nx, p.cy + y + o * ny, p); s /= P.length; tot += s * s; } return tot; };
  let p = { cx: start.x, cy: start.y, R: MODEL.R, a0: MODEL.a0, w: MODEL.w }, c = cost(p);
  const steps = { R: 0.4, a0: 0.02, w: 0.1 }, lim = { R: [24, 27.5], a0: [0.15, 0.6], w: [0.15, 0.9] };
  for (let sweep = 0; sweep < 8; sweep++) { for (const k of Object.keys(steps)) for (const dir of [1, -1]) for (let n = 0; n < 6; n++) { const q = { ...p, [k]: p[k] + dir * steps[k] }; if (lim[k] && (q[k] < lim[k][0] || q[k] > lim[k][1])) break; const cq = cost(q); if (cq < c) { p = q; c = cq; } else break; } for (const k in steps) steps[k] *= 0.7; }
  return { ...p, cost: +c.toFixed(2) };
}

const files = Object.keys(CONFIG).filter((n) => only.length === 0 || only.includes(n));
const report = [];
const fits = {};
const sheet = [];
for (const name of files) {
  const cfg = CONFIG[name];
  const src = path.join(srcDir, name + '.jpg');
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const g = lum(data, W, H);
  const nominal = { x: W - 121, y: cfg.corner === 'br' ? H - 120 : 123 };
  const centre = cfg.centre ? { x: cfg.centre[0], y: cfg.centre[1] } : { x: W - 120.5, y: cfg.corner === 'br' ? H - 120.5 : 119.5 };
  const found = { x: centre.x, y: centre.y, R: 24, s: edgeScore(g, W, centre.x, centre.y, 24) };
  let rgb = Buffer.from(data);
  const regions = [];
  // 1. the sparkle
  if (cfg.method === 'unblend') { const f = fitUnblend(data, W, centre); rgb = unblend(rgb, W, f.cx, f.cy, f.R, f.a0, f.w); fits[name] = f;
    // the real overlay has a slightly brighter rim than its middle: smooth a thin ring over the old edge
    const half = Math.ceil(f.R * 1.45), n = 2 * half + 1, x0 = Math.round(f.cx) - half, y0 = Math.round(f.cy) - half, mask = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = d23(x0 + x - f.cx, y0 + y - f.cy, f.R); mask[y * n + x] = d > 0.6 && d < 1.4 ? 1 : 0; }
    rgb = fillRegion(rgb, W, H, { x0, y0, w: n, h: n }, mask).out; }
  else { const { box, mask } = starMask(found.x, found.y, found.R, cfg.pad ?? 6); rgb = fillRegion(rgb, W, H, box, mask, cfg.grain ?? 0.85).out; }
  regions.push({ cx: found.x, cy: found.y, r: found.R + 8 });
  // 2. extras
  if (cfg.extra?.includes('aitext')) {
    const box = { x0: 6, y0: H - 42, w: 262, h: 38 }; const mask = new Uint8Array(box.w * box.h).fill(1);
    for (let x = 0; x < box.w; x++) { mask[x] = 0; mask[(box.h - 1) * box.w + x] = 0; } // keep a clean border row
    rgb = fillRegion(rgb, W, H, box, mask).out; regions.push({ box });
  }
  if (cfg.extra?.includes('arrow')) {
    // the arrow is one strong orange-brown colour: mask pixels of that colour in the box, plus 3 px around them
    const box = { x0: W - 200, y0: H - 92, w: 168, h: 56 }; const m0 = new Uint8Array(box.w * box.h);
    for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) { const i = ((box.y0 + y) * W + box.x0 + x) * 3; const r = data[i], gg = data[i + 1], b = data[i + 2]; if (r > 100 && r - gg > 32 && r - b > 40 && gg < 150) m0[y * box.w + x] = 1; }
    const mask = new Uint8Array(box.w * box.h);
    for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) if (m0[y * box.w + x]) for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const xx = x + dx, yy = y + dy; if (xx > 0 && yy > 0 && xx < box.w - 1 && yy < box.h - 1) mask[yy * box.w + xx] = 1; }
    rgb = fillRegion(rgb, W, H, box, mask).out; regions.push({ box, arrowPixels: m0.reduce((a, b) => a + b, 0) });
  }
  // 3. write copies
  const jpgOut = path.join(outDir, name + '.jpg'), webpOut = path.join(outDir, name + '.webp');
  await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: +(process.env.PH1_JPEG_Q ?? 86), chromaSubsampling: '4:2:0', mozjpeg: true }).toFile(jpgOut);
  await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: +(process.env.PH1_WEBP_Q ?? 80) }).toFile(webpOut);
  // 4. measure: edge contrast left at the old sparkle, and change outside the patched regions
  const after = await sharp(jpgOut).removeAlpha().raw().toBuffer();
  const ga = lum(after, W, H);
  const before = edgeScore(g, W, found.x, found.y, found.R), left = edgeScore(ga, W, found.x, found.y, found.R);
  let n = 0, sum = 0, max = 0; const hist = new Uint32Array(256);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (regions.some((r) => (r.box ? x >= r.box.x0 - 8 && x < r.box.x0 + r.box.w + 8 && y >= r.box.y0 - 8 && y < r.box.y0 + r.box.h + 8 : Math.hypot(x - r.cx, y - r.cy) < r.r + 8))) continue;
    for (let c = 0; c < 3; c++) { const dv = Math.abs(after[(y * W + x) * 3 + c] - data[(y * W + x) * 3 + c]); sum += dv; n++; hist[dv]++; if (dv > max) max = dv; }
  }
  let acc = 0, p999 = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= 0.999 * n) { p999 = v; break; } }
  const sz = (f) => fs.statSync(f).size;
  report.push({ name, W, H, method: cfg.method, fit: fits[name], centre: [found.x, found.y], R: found.R, edgeBefore: +before.toFixed(1), edgeAfter: +left.toFixed(1), outsideMeanAbsDiff: +(sum / n).toFixed(2), outsideP999: p999, outsideMax: max, jpgKB: [Math.round(sz(src) / 1024), Math.round(sz(jpgOut) / 1024)], webpKB: [Math.round(sz(src.replace(/\.jpg$/, '.webp')) / 1024), Math.round(sz(webpOut) / 1024)] });
  // before/after crops around the sparkle at 3x
  const half = 56, cl = Math.max(0, Math.min(W - 2 * half, Math.round(found.x) - half)), ct = Math.max(0, Math.min(H - 2 * half, Math.round(found.y) - half));
  const A = await sharp(src).extract({ left: cl, top: ct, width: 2 * half, height: 2 * half }).resize(336, 336, { kernel: 'lanczos3' }).toBuffer();
  const B = await sharp(jpgOut).extract({ left: cl, top: ct, width: 2 * half, height: 2 * half }).resize(336, 336, { kernel: 'lanczos3' }).toBuffer();
  sheet.push({ name, A, B });
  if (cfg.extra) { const crop = cfg.extra.includes('aitext') ? { left: 0, top: H - 336, width: 336, height: 336 } : { left: W - 336, top: H - 336, width: 336, height: 336 }; sheet.push({ name: name + ' (' + cfg.extra[0] + ', 1:1)', A: await sharp(src).extract(crop).toBuffer(), B: await sharp(jpgOut).extract(crop).toBuffer() }); }
}
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
const cols = 2; const cw = 336 * 2 + 12, ch = 336 + 6;
const svgLabel = (t) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="330" height="18"><rect width="330" height="18" fill="#000" fill-opacity=".6"/><text x="4" y="13" font-size="12" fill="#fff">${t}</text></svg>`);
for (let s = 0; s * 8 < sheet.length; s++) {
  const part = sheet.slice(s * 8, s * 8 + 8), comp = [];
  part.forEach((p, i) => { const l = (i % cols) * (cw + 8), t = Math.floor(i / cols) * ch; comp.push({ input: p.A, left: l, top: t }, { input: p.B, left: l + 336 + 12, top: t }, { input: svgLabel(p.name.slice(0, 42)), left: l, top: t }); });
  await sharp({ create: { width: cols * (cw + 8), height: Math.ceil(part.length / cols) * ch, channels: 3, background: '#ff00ff' } }).composite(comp).jpeg({ quality: 86 }).toFile(path.join(outDir, `before-after-${s + 1}.jpg`));
}
console.log(report.map((r) => `${r.name.padEnd(36)} ${r.method.padEnd(8)} centre ${r.centre.join(',')} R${r.R} edge ${r.edgeBefore} -> ${r.edgeAfter}  outside mean ${r.outsideMeanAbsDiff} p99.9 ${r.outsideP999} max ${r.outsideMax}  jpg ${r.jpgKB.join('->')}KB webp ${r.webpKB.join('->')}KB`).join('\n'));
