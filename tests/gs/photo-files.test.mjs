// SCRIPT-FIX, tk-test-data: real picture files of every kind against readPhoto_ (R-37, R-40), through the real doPost.
// sharp makes them and says what a whole picture is. A whole one is kept byte for byte; one that was cut never comes in.
import { beforeAll, describe, expect, test } from 'vitest';
import sharp from 'sharp';
import { example, readyScript } from './harness.mjs';

const MAX = 409_600;
const noise = (w, h, channels, seed = 7919) => Buffer.from(Array.from({ length: w * h * channels }, (_, i) => (Math.imul(i + 1, seed) >>> 7) & 255));
const raw = (w, h, channels = 3) => sharp(noise(w, h, channels), { raw: { width: w, height: h, channels } });
const flat = (w, h, channels = 3) => sharp({ create: { width: w, height: h, channels, background: { r: 181, g: 96, b: 58, alpha: 0.5 } } });

/** Sends one picture as the first photo of a new request. */
const send = (picture, mime = 'image/jpeg') => {
  const s = readyScript();
  const { requestId, uploadTokens } = s.post(example('request.create', 'custom piece with two photos').request).data;
  const reply = s.post({ v: 1, action: 'request.uploadPhoto', buildId: 'b1', hp: '', payload: { requestId, uploadToken: uploadTokens[0], index: 0, mime, base64: picture.toString('base64') } });
  return { reply, kept: s.g.drive.filter((f) => f.bytes), rows: s.rows('Uploads') };
};
/** The same look without the rest of the script, for thousands of files. */
const look = (() => {
  const s = readyScript();
  return (picture) => {
    const bytes = [...picture].map((b) => (b > 127 ? b - 256 : b));
    return s.ctx.jpegEnd_(bytes) || s.ctx.pngEnd_(bytes);
  };
})();

/** A grey JPEG with restart markers: sharp cannot write one. Each block is two codes of the standard tables, 6 bits. */
const withRestarts = (blocksWide, blocksHigh, every) => {
  const part = (marker, body) => Buffer.concat([Buffer.from([0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255]), Buffer.from(body)]);
  const dc = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; // 0 is "00"
  const ac = [0, 0, 0, 1, ...Array(12).fill(0), 0]; // the end of the block is "0000"
  const pack = (n) => {
    let bits = '000000'.repeat(n);
    while (bits.length % 8) bits += '1';
    return bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  };
  const [w, h, all] = [blocksWide * 8, blocksHigh * 8, blocksWide * blocksHigh];
  const scan = [];
  for (let done = 0, n = 0; done < all; done += every, n++) {
    if (n > 0) scan.push(0xff, 0xd0 + ((n - 1) % 8));
    scan.push(...pack(Math.min(every, all - done)));
  }
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]), part(0xdb, [0, ...Array(64).fill(16)]), part(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]),
    part(0xc4, [0, ...dc]), part(0xc4, [0x10, ...ac]), part(0xdd, [every >> 8, every & 255]), part(0xda, [1, 1, 0, 0, 63, 0]), Buffer.from(scan), Buffer.from([0xff, 0xd9]),
  ]);
};

const files = {}; // name -> bytes, each a whole picture without details
beforeAll(async () => {
  const jpeg = {
    'quality 1': raw(300, 200).jpeg({ quality: 1 }),
    'quality 100': raw(200, 150).jpeg({ quality: 100, chromaSubsampling: '4:4:4' }),
    progressive: raw(300, 200).jpeg({ progressive: true }),
    'progressive, quality 100': raw(150, 150).jpeg({ progressive: true, quality: 100 }),
    mozjpeg: raw(300, 200).jpeg({ mozjpeg: true }),
    '1 by 1': flat(1, 1).jpeg(),
    '1 by 1, progressive': flat(1, 1).jpeg({ progressive: true }),
    '1 by 4000': flat(1, 4000).jpeg(),
    '4000 by 1': flat(4000, 1).jpeg(),
    '4000 by 4000, one colour': flat(4000, 4000).jpeg({ quality: 40 }),
    grey: raw(200, 100).greyscale().jpeg(),
    'grey, progressive': raw(200, 100).greyscale().jpeg({ progressive: true }),
    CMYK: raw(120, 90).toColourspace('cmyk').jpeg(),
    'colour profile sRGB': raw(120, 90).withIccProfile('srgb').jpeg(),
    'colour profile P3': raw(120, 90).withIccProfile('p3').jpeg(),
    white: sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#fff' } }).jpeg({ quality: 80 }),
    black: sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#000' } }).jpeg({ quality: 80 }),
  };
  const png = {
    'PNG with alpha': flat(120, 80, 4).png(),
    'PNG 16 bit': raw(60, 40).toColourspace('rgb16').png(),
    'PNG 16 bit, grey': raw(60, 40).toColourspace('grey16').png(),
    'PNG interlaced': raw(120, 80).png({ progressive: true }),
    'PNG palette': raw(120, 80).png({ palette: true, colours: 16 }),
    'PNG palette with alpha': raw(120, 80, 4).png({ palette: true }),
    'PNG grey': raw(120, 80).greyscale().png(),
    'PNG 1 by 1': flat(1, 1, 4).png(),
    'PNG without compression': raw(120, 80).png({ compressionLevel: 0 }),
    'PNG with a colour profile': raw(120, 80).withIccProfile('p3').png(),
  };
  for (const [name, picture] of Object.entries({ ...jpeg, ...png })) files[name] = await picture.toBuffer();
  files['restart markers'] = withRestarts(40, 30, 4);
  files['a restart marker after each block'] = withRestarts(20, 20, 1);
});

describe('no whole picture is refused', () => {
  test('sharp opens each of them, and the script keeps it byte for byte', async () => {
    expect((await sharp(files.CMYK).metadata()).space).toBe('cmyk');
    expect((await sharp(files['PNG 16 bit']).metadata()).depth).toBe('ushort');
    expect(files['restart markers'].includes(Buffer.from([0xff, 0xd7]))).toBe(true);
    for (const [name, picture] of Object.entries(files)) {
      const { width, height } = await sharp(picture, { failOn: 'warning' }).raw().toBuffer({ resolveWithObject: true }).then((r) => r.info);
      expect(width * height, name).toBeGreaterThan(0);
      expect(picture.length, name).toBeLessThanOrEqual(MAX);
      const { reply, kept, rows } = send(picture);
      expect(reply.ok, `${name}: ${JSON.stringify(reply)}`).toBe(true);
      expect(kept[0].bytes.equals(picture), name).toBe(true);
      expect(rows, name).toHaveLength(1);
    }
  }, 60_000);
  test('one of nearly the largest size, and one just over it', async () => {
    let best = null;
    let over = null;
    const large = noise(400, 1600, 3);
    for (let h = 400; !over; h += 8) {
      const b = await sharp(large.subarray(0, 400 * h * 3), { raw: { width: 400, height: h, channels: 3 } }).jpeg({ quality: 100, chromaSubsampling: '4:4:4' }).toBuffer();
      if (b.length <= MAX) best = b;
      else over = b;
    }
    expect(best.length).toBeGreaterThan(MAX * 0.97);
    expect(send(best).reply.ok).toBe(true);
    expect(send(over).reply.error).toMatchObject({ code: 'INVALID_FIELD', field: 'base64' });
  }, 30_000);
  test('a photo as a phone makes it (EXIF, turned) is refused, and the same one drawn again is taken', async () => {
    for (const orientation of [1, 3, 6, 8]) {
      const phone = await raw(120, 80).withMetadata({ orientation }).withExif({ IFD0: { Make: 'zebra' }, IFD3: { GPSLatitude: '18/1 31/1 0/1' } }).jpeg().toBuffer();
      expect(send(phone).reply.error).toMatchObject({ code: 'INVALID_FIELD' });
      expect(send(await sharp(phone).rotate().jpeg().toBuffer()).reply.ok).toBe(true);
    }
  }, 60_000);
});

describe('no cut, empty or disguised file comes in', () => {
  test('each file cut at 400 places (a large one at 40), and at each of its last 40 bytes', () => {
    for (const [name, whole] of Object.entries(files)) {
      expect(look(whole), name).toBe(whole.length);
      const places = new Set(Array.from({ length: 40 }, (_, i) => whole.length - 1 - i));
      const count = whole.length > 60_000 ? 40 : 400;
      for (let i = 0; i < count; i++) places.add(Math.floor((i * whole.length) / count));
      for (const n of places) if (n >= 0) expect(look(whole.subarray(0, n)), `${name}, ${n} of ${whole.length}`).toBe(0);
    }
  }, 60_000);
  test('zeros or FF in place of the second half, as a broken download leaves them', () => {
    for (const [name, whole] of Object.entries(files)) {
      for (const fill of [0, 0xff]) {
        const broken = Buffer.from(whole).fill(fill, whole.length >> 1);
        expect(look(broken), `${name}, ${fill}`).toBe(0);
      }
    }
  });
  test('nothing, one byte, WebP, GIF, AVIF and TIFF, with either name', async () => {
    const others = await Promise.all(['webp', 'gif', 'avif', 'tiff'].map((kind) => raw(60, 40)[kind]().toBuffer()));
    for (const b of [Buffer.from([0]), Buffer.from([0xff, 0xd8]), ...others]) {
      for (const mime of ['image/jpeg', 'image/png']) {
        const { reply, kept, rows } = send(b, mime);
        expect(reply.error).toMatchObject({ code: 'INVALID_FIELD' });
        expect([kept, rows]).toEqual([[], []]);
      }
    }
    expect(send(Buffer.alloc(0)).reply.error).toMatchObject({ code: 'INVALID_FIELD' });
  });
});
