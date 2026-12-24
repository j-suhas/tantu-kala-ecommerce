// Shared by the L4-1 specs: a pretend order script that follows tests/contracts/contract.json, and made-up pictures.
import { createHash, randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { contract, PHONE, OTHER_PHONE, EMAIL } from '../../../tests/contracts/load.mjs';
import { requestProblems } from '../../../tests/contracts/guards.mjs';
import { FAKE } from './playwright.config.mjs';

export { EMAIL, OTHER_PHONE, PHONE, contract };
export const URL = '/custom-order/';
export const WORDS = 'Sample description of a piece.';
export const id = (page, name) => page.getByTestId(name);

const MESSAGES = {
  INVALID_FIELD: 'Please check this detail and try again.',
  NOT_FOUND: 'This photo could not be added. Please send it on WhatsApp.',
  RATE_LIMITED: 'Too many tries just now. Please wait a few minutes, or message us on WhatsApp.',
  SERVER: 'Something went wrong on our side. Please try again, or message us on WhatsApp.',
};
export const no = (code, more = {}) => ({ ok: false, error: { code, message: MESSAGES[code], retryable: code === 'RATE_LIMITED' || code === 'SERVER', ...more } });

const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const token = () => randomBytes(16).toString('base64url');
const hash = (v) => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex');

/** JPEG or PNG, and no EXIF (R-37, R-40). */
export function photoProblem(base64) {
  const b = Buffer.from(base64, 'base64');
  if (b.length > 409_600) return 'too big';
  if (b.subarray(0, 3).toString('hex') !== 'ffd8ff') return 'not a JPEG';
  return b.includes('Exif\0\0') || b.includes('http://ns.adobe.com/xap') ? 'has EXIF' : null;
}

/**
 * The server for one test, for every tab of its context. `plan` decides about one message before the server sees it:
 *   'offline'  it never arrives          'lost'   it is handled, but the answer does not come back
 *   an object  this answer instead       nothing  the normal answer. A number waits so many ms first.
 */
export async function pretend(context, plan = () => undefined) {
  const server = { sent: [], requests: [], problems: [], plan };
  const byKey = new Map();
  let made = 0;
  const handle = (m) => {
    if (m.hp) return { ok: true, data: {} };
    if (m.action === 'request.create') {
      const same = byKey.get(m.key);
      if (same) return same.hash === hash(m.payload) ? { ok: true, data: { requestId: same.requestId, uploadTokens: same.tokens } } : no('INVALID_FIELD', { field: 'key', message: 'We may already have this with other details. Please message us on WhatsApp.' });
      const n = made++;
      const request = {
        hash: hash(m.payload), payload: m.payload, photos: [],
        requestId: `RQ-000000-FAK${ID_CHARS[n]}`,
        tokens: Array.from({ length: m.payload.photoCount }, token),
      };
      byKey.set(m.key, request);
      server.requests.push(request);
      return { ok: true, data: { requestId: request.requestId, uploadTokens: request.tokens } };
    }
    const { requestId, uploadToken, index, base64 } = m.payload;
    const request = server.requests.find((r) => r.requestId === requestId);
    if (!request || request.tokens[index] !== uploadToken) return no('NOT_FOUND');
    const problem = photoProblem(base64);
    if (problem) return server.problems.push(problem), no('INVALID_FIELD', { field: 'base64' });
    const before = request.photos[index];
    if (before) return before.hash === hash(base64) ? { ok: true, data: { ok: true } } : no('NOT_FOUND');
    request.photos[index] = { hash: hash(base64), base64 };
    return { ok: true, data: { ok: true } };
  };
  await context.route(`${FAKE}/exec`, async (route) => {
    const m = JSON.parse(route.request().postData());
    server.sent.push(m);
    if (!m.hp) server.problems.push(...requestProblems(m));
    let what = server.plan(m, server.sent.filter((x) => x.action === m.action).length);
    if (typeof what === 'number') {
      await new Promise((done) => setTimeout(done, what));
      what = undefined;
    }
    if (what === 'offline') return route.abort('internetdisconnected').catch(() => {});
    const reply = typeof what === 'object' ? what : handle(m);
    if (what === 'lost') return route.abort('connectionreset').catch(() => {});
    await route.fulfill({ json: { ...reply, serverTime: new Date().toISOString() } }).catch(() => {}); // the page may be gone
  });
  // Nothing else leaves this computer.
  server.outside = [];
  await context.route(/^https?:\/\/(?!localhost)/, (route) => (server.outside.push(route.request().url()), route.abort()));
  return server;
}
export const creates = (server) => server.sent.filter((m) => m.action === 'request.create');
export const uploads = (server) => server.sent.filter((m) => m.action === 'request.uploadPhoto');

export async function fill(page, more = {}) {
  for (const [field, value] of Object.entries({ description: WORDS, name: 'Sample Customer', phone: PHONE, ...more })) await id(page, `field-${field}`).fill(value);
}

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
  file('phone.heic', Buffer.from('0000001c6674797068656963000000006d696631686569636d696166', 'hex'), 'image/heic'),
  file('empty.jpg', Buffer.alloc(0)),
];
export const pick = (page, ...files) => id(page, 'photo-input').setInputFiles(files);
/** Waits until no file is being made ready. */
export async function picked(page, n) {
  const { expect } = await import('@playwright/test');
  await expect(page.locator('[data-testid="request-form"] [data-testid="photo"]')).toHaveCount(n, { timeout: 30_000 });
  await expect(id(page, 'send')).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
}
export const look = (base64) => sharp(Buffer.from(base64, 'base64'));
export async function colourAt(base64, x, y) {
  const { data, info } = await look(base64).raw().toBuffer({ resolveWithObject: true });
  const at = (Math.round(y) * info.width + Math.round(x)) * info.channels;
  return [...data.subarray(at, at + 3)];
}
