/**
 * A photo on its way out of the phone (REQ-2, LLD-05 section 8): read, turned upright, made smaller and saved again
 * as JPEG. Only what comes out of here is sent: no file name, no place, no camera details (R-40).
 */
export const MAX_PHOTOS = 5;
/** `base64` in tests/contracts/contract.json holds this many bytes. */
export const MAX_BYTES = 409_600;
/** A file that a browser may not survive reading. Phone photos are far below it. */
const MAX_FILE = 60_000_000;

/** Longest side in px and JPEG quality. The first version that is small enough is sent. */
export const STEPS: [side: number, quality: number][] = [
  [1600, 0.8],
  [1600, 0.65],
  [1600, 0.5],
  [1200, 0.6],
  [900, 0.6],
];

export async function fit(encode: (side: number, quality: number) => Promise<Uint8Array>): Promise<Uint8Array | null> {
  for (const [side, quality] of STEPS) {
    const bytes = await encode(side, quality);
    if (bytes.length <= MAX_BYTES) return bytes;
  }
  return null;
}

/**
 * The same JPEG without EXIF and XMP (both APP1), IPTC (APP13) and comments. Drawing it again has already dropped
 * those of the file, but some browsers write a small EXIF part of their own, and the server refuses any (R-40).
 * null: this is not a whole JPEG.
 */
export function withoutDetails(jpeg: Uint8Array): Uint8Array | null {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return null;
  const keep = [jpeg.subarray(0, 2)];
  for (let at = 2; at + 4 <= jpeg.length; ) {
    const marker = jpeg[at + 1];
    if (jpeg[at] !== 0xff) return null;
    if (marker === 0xda) {
      const out = new Uint8Array(keep.reduce((n, p) => n + p.length, jpeg.length - at));
      let to = 0;
      for (const part of [...keep, jpeg.subarray(at)]) {
        out.set(part, to);
        to += part.length;
      }
      return out;
    }
    const size = jpeg[at + 2] * 256 + jpeg[at + 3];
    if (size < 2) return null;
    if (![0xe1, 0xed, 0xfe].includes(marker)) keep.push(jpeg.subarray(at, at + 2 + size));
    at += 2 + size;
  }
  return null;
}

export function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** The picture as the phone shows it: an <img> follows the turn that the camera noted, a `data:` address needs no new host (R-53). */
async function read(file: Blob): Promise<HTMLImageElement> {
  const url = await new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = fail;
    reader.readAsDataURL(file);
  });
  const img = new Image();
  await new Promise((done, fail) => {
    img.onload = done;
    img.onerror = fail;
    img.src = url;
  });
  if (!img.naturalWidth || !img.naturalHeight) throw new Error('no size');
  // Without this the page stands still while a large photo is unpacked. A browser that cannot do it unpacks it later.
  await img.decode().catch(() => {});
  return img;
}

function draw(from: HTMLImageElement | HTMLCanvasElement, side: number): HTMLCanvasElement {
  const [w, h] = from instanceof HTMLImageElement ? [from.naturalWidth, from.naturalHeight] : [from.width, from.height];
  const scale = Math.min(1, side / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ink = canvas.getContext('2d')!;
  ink.fillStyle = '#fff'; // a see-through PNG would turn black
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.imageSmoothingQuality = 'medium'; // 'high' took twice as long on a slow phone
  ink.drawImage(from, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export interface Photo {
  base64: string;
  /** A small copy for the list, as a `data:` address. */
  preview: string;
}

/** One file. Call it for one after the other: a photo of 12 megapixels takes about 50 MB while it is drawn. */
export async function prepare(file: Blob): Promise<Photo | 'unreadable' | 'large'> {
  if (file.size > MAX_FILE) return 'large';
  let full: HTMLCanvasElement | undefined;
  try {
    full = draw(await read(file), STEPS[0][0]);
    let now = full;
    const bytes = await fit(async (side, quality) => {
      if (Math.max(now.width, now.height) > side) now = draw(full!, side);
      const blob = await new Promise<Blob | null>((done) => now.toBlob(done, 'image/jpeg', quality));
      const clean = blob && withoutDetails(new Uint8Array(await blob.arrayBuffer()));
      if (!clean) throw new Error('no JPEG');
      return clean;
    });
    if (!bytes) return 'large';
    return { base64: toBase64(bytes), preview: draw(full, 168).toDataURL('image/jpeg', 0.7) };
  } catch {
    return 'unreadable';
  } finally {
    if (full) full.width = 0; // iPhones give the memory back only now
  }
}
