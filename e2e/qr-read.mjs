// Reads a QR code from a picture of the page, as a phone would: the squares are taken from the pixels. No error
// correction, because a screenshot has no dirt on it: one wrong square makes the text wrong and the test red.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');
// Only the tables of the standard: places of the small squares, and how the data is split into blocks.
const { getPositions } = require('qrcode/lib/core/alignment-pattern');
const { getBlocksCount, getTotalCodewordsCount } = require('qrcode/lib/core/error-correction-code');
const LEVELS = require('qrcode/lib/core/error-correction-level');
const { getSymbolTotalCodewords } = require('qrcode/lib/core/utils');

function squares(png) {
  const { width, height, data } = PNG.sync.read(png);
  const dark = (x, y) => {
    const i = (Math.floor(y) * width + Math.floor(x)) * 4;
    return data[i] + data[i + 1] + data[i + 2] < 382;
  };
  let left = Infinity, right = -1, top = Infinity;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (dark(x, y)) {
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y);
  }
  let run = 0;
  while (dark(left + run, top + 1)) run++; // the upper edge of the corner square: 7 squares
  const n = Math.round((right - left + 1) / (run / 7));
  const px = (right - left + 1) / n;
  if (left < 3.5 * px) throw new Error('The empty edge around the code is too small.');
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => dark(left + (c + 0.5) * px, top + (r + 0.5) * px)));
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

export function readQr(png) {
  const m = squares(png);
  const n = m.length;
  const version = (n - 17) / 4;
  if (!Number.isInteger(version) || version < 1 || version > 40) throw new Error(`Not a QR code: ${n} squares`);
  const head = [0, 1, 2, 3, 4].map((c) => (m[8][c] ? 1 : 0) ^ [1, 0, 1, 0, 1][c]);
  const level = [LEVELS.M, LEVELS.L, LEVELS.H, LEVELS.Q][(head[0] << 1) | head[1]];
  const mask = MASKS[(head[2] << 2) | (head[3] << 1) | head[4]];
  const near = getPositions(version);
  const fixed = (r, c) =>
    (r < 9 && c < 9) || (r < 9 && c >= n - 8) || (r >= n - 8 && c < 9) || r === 6 || c === 6 ||
    (version > 6 && ((r < 6 && c >= n - 11) || (c < 6 && r >= n - 11))) ||
    near.some(([y, x]) => Math.abs(r - y) < 3 && Math.abs(c - x) < 3);

  const bits = [];
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const col of [c, c - 1]) if (!fixed(r, col)) bits.push(m[r][col] !== mask(r, col) ? 1 : 0);
    }
  }
  const words = Array.from({ length: Math.floor(bits.length / 8) }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));

  const total = getSymbolTotalCodewords(version);
  const blocks = getBlocksCount(version, level);
  const dataWords = total - getTotalCodewordsCount(version, level);
  const longOnes = total % blocks;
  const short = Math.floor(dataWords / blocks);
  const parts = Array.from({ length: blocks }, () => []);
  let at = 0;
  for (let i = 0; i <= short; i++) for (let b = 0; b < blocks; b++) if (i < short || b >= blocks - longOnes) parts[b].push(words[at++]);
  const stream = parts.flat().map((w) => w.toString(2).padStart(8, '0')).join('');

  let pos = 0;
  const take = (k) => parseInt(stream.slice(pos, (pos += k)), 2);
  const big = version < 10 ? 0 : version < 27 ? 1 : 2;
  const SIGNS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  const bytes = [];
  const add = (s) => bytes.push(...Buffer.from(s));
  for (;;) {
    const mode = stream.length - pos < 4 ? 0 : take(4);
    if (mode === 0) return Buffer.from(bytes).toString('utf8');
    if (mode === 4) for (let k = take(big ? 16 : 8); k > 0; k--) bytes.push(take(8));
    else if (mode === 2) {
      let k = take([9, 11, 13][big]);
      for (; k > 1; k -= 2) { const v = take(11); add(SIGNS[Math.floor(v / 45)] + SIGNS[v % 45]); }
      if (k) add(SIGNS[take(6)]);
    } else if (mode === 1) {
      let k = take([10, 12, 14][big]);
      for (; k > 2; k -= 3) add(String(take(10)).padStart(3, '0'));
      if (k) add(String(take(k === 2 ? 7 : 4)).padStart(k, '0'));
    } else throw new Error(`Unknown part in the code: ${mode}`);
  }
}
