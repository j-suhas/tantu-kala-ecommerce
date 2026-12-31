// Made-up pictures (from work/L4-1/e2e-proposed/help.mjs).
import sharp from 'sharp';
import { id } from './kit.mjs';
// ---- Pictures ----

const file = (name, buffer, mimeType = 'image/jpeg') => ({ name, mimeType, buffer });
/** Soft noise: compresses like a photo of yarn, not like a flat colour. */
const yarn = (width, height, sigma) => sharp({ create: { width, height, channels: 3, noise: { type: 'gaussian', mean: 140, sigma } } });

export const picture = async (name = 'IMG_sample.jpg', colour = '#b5603a', width = 900, height = 700) =>
  file(name, await sharp({ create: { width, height, channels: 3, background: colour } }).jpeg().toBuffer());

/** Stored on its side (600 x 400 with a red band on the left), with a note to turn it and a place. Upright: 400 x 600, red on top. */
export async function turned() {
  const red = await sharp({ create: { width: 200, height: 400, channels: 3, background: '#ff0000' } }).png().toBuffer();
  const buffer = await sharp({ create: { width: 600, height: 400, channels: 3, background: '#0000ff' } })
    .composite([{ input: red, left: 0, top: 0 }])
    .withExif({ IFD0: { Make: 'SAMPLECAM' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '28/1 36/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '77/1 12/1 0/1' } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  return file('home-sample.jpg', buffer);
}
/** 12 megapixels, about 5 MB. */
export const huge = async () => file('huge.jpg', await yarn(4000, 3000, 40).blur(1).jpeg({ quality: 92 }).toBuffer());
/** Hard noise, the worst there is: it has to go down to 900 px. */
export const noisy = async () => file('noise.png', await yarn(2000, 2000, 90).png().toBuffer(), 'image/png');
export const notPhotos = [
  file('letter.jpg', Buffer.from('This is a text, not a photo.')),
  file('phone.heic', Buffer.from('\0\0\0\x1cftypheic\0\0\0\0mif1heicmiaf', 'latin1'), 'image/heic'),
  file('empty.jpg', Buffer.alloc(0)),
];
export const pick = (page, ...files) => id(page, 'photo-input').setInputFiles(files);
/** Waits until no file is being made ready. */
export async function picked(page, n) {
  const { expect } = await import('@playwright/test');
  await expect(page.locator('[data-testid="request-form"] [data-testid="photo"]')).toHaveCount(n, { timeout: 30_000 });
  await expect(id(page, 'send')).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
}
export const look = (b) => sharp(Buffer.isBuffer(b) ? b : Buffer.from(b, 'base64'));
export async function colourAt(base64, x, y) {
  const { data, info } = await look(base64).raw().toBuffer({ resolveWithObject: true });
  const at = (Math.round(y) * info.width + Math.round(x)) * info.channels;
  return [...data.subarray(at, at + 3)];
}
