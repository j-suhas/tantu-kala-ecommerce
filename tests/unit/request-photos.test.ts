// L4-1: what leaves the phone. The reading and drawing itself is tested in the browser (work/L4-1/e2e-proposed).
import { describe, expect, it } from 'vitest';
import contract from '../contracts/contract.json';
import { MAX_BYTES, MAX_PHOTOS, STEPS, fit, withoutDetails } from '../../src/components/request/photos';

const { fields } = contract.actions['request.create'];
const base64 = contract.actions['request.uploadPhoto'].fields.base64;

describe('limits', () => {
  it('are those of the contract', () => {
    expect(MAX_PHOTOS).toBe(fields.photoCount.max);
    expect(Buffer.alloc(MAX_BYTES).toString('base64')).toHaveLength(base64.max);
    expect(Buffer.alloc(MAX_BYTES + 3).toString('base64').length).toBeGreaterThan(base64.max);
  });
  it('start with 1,600 px and quality 0.8, and every next step is smaller', () => {
    expect(STEPS[0]).toEqual([1600, 0.8]);
    for (let i = 1; i < STEPS.length; i++) {
      const [side, quality] = STEPS[i];
      const [before, more] = STEPS[i - 1];
      expect(side < before || (side === before && quality < more)).toBe(true);
    }
  });
});

describe('fit', () => {
  const of = (n: number) => new Blob([new Uint8Array(n)]);
  /** A picture that needs `bytes` at 1,600 px and full quality. */
  const picture = (bytes: number, asked: number[][] = []) => async (side: number, quality: number) => {
    asked.push([side, quality]);
    return of(Math.round(bytes * (side / 1600) ** 2 * quality));
  };

  it('keeps the first version that fits and asks for no other', async () => {
    const asked: number[][] = [];
    expect((await fit(picture(100_000, asked)))?.size).toBe(80_000);
    expect(asked).toEqual([[1600, 0.8]]);
  });
  it('takes exactly the largest size, and not one byte more', async () => {
    const sizes = [MAX_BYTES + 1, MAX_BYTES];
    const asked: number[][] = [];
    const out = await fit(async (side, quality) => (asked.push([side, quality]), of(sizes[asked.length - 1])));
    expect(out?.size).toBe(MAX_BYTES);
    expect(asked).toEqual(STEPS.slice(0, 2));
  });
  it('goes down step by step until it fits', async () => {
    const asked: number[][] = [];
    const out = await fit(picture(1_200_000, asked));
    expect(out!.size).toBeLessThanOrEqual(MAX_BYTES);
    expect(asked).toEqual(STEPS.slice(0, asked.length));
    expect(asked.length).toBeGreaterThan(1);
  });
  it('gives null when it never fits', async () => {
    const asked: number[][] = [];
    expect(await fit(picture(90_000_000, asked))).toBeNull();
    expect(asked).toEqual(STEPS);
  });
});

describe('withoutDetails', () => {
  const read = async (jpeg: Blob | null) => [...new Uint8Array(await jpeg!.arrayBuffer())];
  const bytes = (...parts: (number[] | string)[]) =>
    Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));
  const START = [0xff, 0xd8];
  const JFIF = [0xff, 0xe0, 0, 4, 1, 1];
  const TABLE = [0xff, 0xdb, 0, 3, 7];
  // After the start of the picture data everything stays, also bytes that look like a marker.
  const DATA = [0xff, 0xda, 0, 2, 9, 9, 0xff, 0x00, 0xff, 0xe1, 0, 2, 0xff, 0xd9];
  const part = (marker: number, text: string) => bytes([0xff, marker, 0, text.length + 2], text);

  it('takes out EXIF, XMP, IPTC and comments, wherever they stand, and nothing else', async () => {
    const dirty = bytes(START, [...part(0xe1, 'Exif\0\0GPS')], JFIF, [...part(0xe1, 'http://ns.adobe.com/xap/')], [...part(0xed, 'Photoshop')], TABLE, [...part(0xfe, 'a comment')], DATA);
    expect(await read(withoutDetails(dirty))).toEqual([...bytes(START, JFIF, TABLE, DATA)]);
  });
  it('keeps only JFIF, the colour profile and the colour note of the parts that programs add', async () => {
    const added = Array.from({ length: 16 }, (_, i) => 0xe0 + i);
    const out = await read(withoutDetails(bytes(START, ...added.map((m) => [...part(m, 'x')]), TABLE, DATA)));
    expect(out).toEqual([...bytes(START, ...[0xe0, 0xe2, 0xee].map((m) => [...part(m, 'x')]), TABLE, DATA)]);
  });
  it('leaves a clean picture as it is', async () => {
    const clean = bytes(START, JFIF, TABLE, DATA);
    expect(await read(withoutDetails(clean))).toEqual([...clean]);
  });
  it('gives null for a file that was cut off, also with a whole small picture in its EXIF part', () => {
    const inside = [0xff, 0xe1, 0, 6, 1, 2, 0xff, 0xd9];
    const whole = bytes(START, inside, TABLE, DATA);
    expect(withoutDetails(whole)).not.toBeNull();
    for (let n = 0; n < whole.length; n++) expect([n, withoutDetails(whole.subarray(0, n))]).toEqual([n, null]);
  });
  it('takes bytes that only fill, and what cameras hang behind the picture', () => {
    expect(withoutDetails(bytes(START, [0xff, 0xff], JFIF, TABLE, DATA, [1, 2, 3]))).not.toBeNull();
  });
  it('gives null for anything that is not a whole JPEG, so that it is never sent', () => {
    for (const bad of [bytes(), bytes('GIF89a'), bytes('<html>'), bytes(START), bytes(START, JFIF), bytes(START, [0xff, 0xe1, 0xff, 0xff, 1]), bytes(START, [0x12, 0x34, 0, 2]), bytes(START, [0xff, 0xe1, 0, 0])])
      expect(withoutDetails(bad)).toBeNull();
  });
});
