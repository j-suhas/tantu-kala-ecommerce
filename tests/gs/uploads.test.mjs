// request.uploadPhoto: what is let in, one photo for each token, Drive, and a repeat after a fault (L4-1 part B).
import { beforeAll, describe, expect, test } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { contract, load } from '../contracts/load.mjs';
import { comparable, during, example, gsFiles, gsSource, HOUR, MINUTE, NOON, probe, problemsOf, readyScript, SETUP } from './harness.mjs';
import { OWNER, shop } from './owner-kit.mjs';

const ASK = example('request.create', 'custom piece with two photos').request;
const { cases } = load('request.uploadPhoto');
const FIRST = cases[0].request.payload.base64;
const DAY_LIMIT = contract.limits['photo.day'].count;
const MAX = 409_600; // LLD-05 section 4a
const code = (r) => (r.ok ? 'OK' : r.error.code);
const lastLog = (s) => s.rows('Log').at(-1);
const broken = () => { throw new Error('zebra: Google is away'); };
const base64 = (bytes) => Buffer.from(bytes).toString('base64');
const files = (s) => s.g.drive.filter((f) => f.bytes && !f.trashed);
const folders = (s) => s.g.drive.filter((f) => !f.bytes);

/** A saved request with `count` photos to come. */
const saved = (s, count = 2, i = 0) => {
  const m = structuredClone(ASK);
  m.key = `FAKE-foto-key-${String(i).padStart(8, '0')}`;
  m.payload.photoCount = count;
  const { requestId, uploadTokens } = s.post(m).data;
  return { id: requestId, tokens: uploadTokens };
};
const upload = (r, index = 0, text = FIRST, over = {}) => ({
  v: 1, action: 'request.uploadPhoto', buildId: 'b1', hp: '',
  payload: { requestId: r.id, uploadToken: r.tokens[index], index, mime: 'image/jpeg', base64: text, ...over },
});
/** Another small picture for each n. */
const small = (n) => { const b = Buffer.from(FIRST, 'base64'); b[b.length - 1] = n & 255; b[b.length - 2] = n >> 8; return base64(b); };

const part = (marker, body) => Buffer.concat([Buffer.from([0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255]), Buffer.from(body, 'latin1')]);
const START = Buffer.from([0xff, 0xd8]);
let jpeg, progressive, exif, png, pngText;
beforeAll(async () => {
  const noise = Buffer.from(Array.from({ length: 120 * 80 * 3 }, (_, i) => (i * 7919) % 251));
  const picture = () => sharp(noise, { raw: { width: 120, height: 80, channels: 3 } });
  jpeg = await picture().jpeg().toBuffer();
  progressive = await picture().withIccProfile('srgb').jpeg({ progressive: true }).toBuffer();
  exif = await picture().withExif({ IFD0: { Copyright: 'zebra' } }).jpeg().toBuffer();
  png = await picture().png().toBuffer();
  pngText = await picture().withExif({ IFD0: { Copyright: 'zebra' } }).png().toBuffer();
});

describe('every example of the contract', () => {
  for (const c of cases) {
    test(c.id, () => {
      const s = readyScript();
      const mine = saved(s);
      const other = saved(s, 2, 1);
      const request = structuredClone(c.request);
      // The made-up number and token stand for those of the saved request.
      if (request.payload.requestId.startsWith('RV')) {
        const id = 'RV-260101-FAKA';
        s.seed('Reviews', { id, createdAt: new Date(NOON), photoCount: 1 });
        Object.assign(request.payload, { requestId: id, uploadToken: s.ctx.token_('upload', id, 0) });
      } else {
        Object.assign(request.payload, { requestId: c.id === 'token of another request' ? other.id : mine.id, uploadToken: mine.tokens[0] });
      }
      if (c.id === 'same photo again' || c.id.startsWith('other photo')) s.post(upload(mine));
      if (c.id.endsWith('broke off')) {
        s.g.fail['drive create'] = broken;
        expect(code(s.post(upload(mine)))).toBe('SERVER');
        s.g.fail = {};
      }
      if (c.id === 'too many tries') for (let i = 0; i < DAY_LIMIT; i++) s.seed('Uploads', { id: `RQ-${i}`, index: 0, createdAt: new Date(NOON), photoHash: 'h', fileId: 'f' });
      if (c.id === 'try again') s.g.refuseLock = 1;
      const before = files(s).length;
      const reply = s.post(request);
      expect(comparable(reply)).toEqual(comparable(c.reply));
      if (request.hp === '') expect(problemsOf('request.uploadPhoto', reply)).toEqual([]);
      const isNew = ['first photo', 'photo of a review'].includes(c.id) || c.id.endsWith('broke off');
      expect(files(s)).toHaveLength(before + (isNew ? 1 : 0));
    });
  }
});

describe('where a photo goes', () => {
  test('two photos: one folder of the request in one folder for all, names from the script, the row says where', () => {
    const s = shop();
    s.g.props.ENV = 'production';
    const r = saved(s);
    expect(s.g.drive).toEqual([]); // R-38: no folder before the first photo
    s.post(upload(r, 1, base64(jpeg), { mime: 'image/png', name: '../evil.html', fileName: 'evil.html' }));
    s.post(upload(r, 0, base64(progressive)));
    const [all, mine] = folders(s);
    expect(folders(s).map((f) => f.name)).toEqual(['Tantu Kala photos', r.id]);
    expect(mine.parents).toEqual([all.id]);
    expect(files(s).map((f) => [f.name, f.mimeType, f.parents])).toEqual([[`${r.id}-photo-2.jpg`, 'image/jpeg', [mine.id]], [`${r.id}-photo-1.jpg`, 'image/jpeg', [mine.id]]]);
    expect(files(s)[0].bytes.equals(jpeg)).toBe(true);
    expect(files(s)[1].bytes.equals(progressive)).toBe(true);
    expect(s.rows('Requests')[0].photosFolderUrl).toBe(`https://drive.google.com/drive/folders/${mine.id}`);
    expect(s.rows('Uploads').map((u) => [u.id, u.index, u.fileId, u.createdAt.getTime()])).toEqual([[r.id, 1, files(s)[0].id, NOON], [r.id, 0, files(s)[1].id, NOON]]);
    expect(lastLog(s)).toMatchObject({ action: 'request.uploadPhoto', code: 'OK', error: '' });
    const second = saved(s, 1, 1);
    s.post(upload(second));
    expect(folders(s).map((f) => f.name)).toEqual(['Tantu Kala photos', r.id, second.id]);
    expect(s.g.mail).toHaveLength(2); // one for each request, none for a photo
  });
  test('the test copy has a folder of its own; a folder in the bin is not used again', () => {
    const s = readyScript();
    s.post(upload(saved(s, 1)));
    expect(folders(s)[0].name).toBe('Tantu Kala photos (test)');
    for (const f of s.g.drive) f.trashed = true;
    s.post(upload(saved(s, 1, 1)));
    expect(folders(s).filter((f) => !f.trashed)).toHaveLength(2);
    expect(files(s)).toHaveLength(1);
  });
  test('R-39: nothing in the script shares anything, and no file but Uploads.gs uses Drive', () => {
    for (const f of gsFiles()) expect(gsSource(f), f).not.toMatch(/setSharing|\badd(?:Viewer|Editor|Commenter)s?\b|\bANYONE|Permissions\b|DriveApp|webContentLink|thumbnailLink|trashed: true/);
    expect(gsFiles().filter((f) => /\bDrive\.Files\b/.test(gsSource(f)))).toEqual(['Uploads.gs']);
  });
});

describe('R-37: what is let in', () => {
  const refused = (s, r, text) => {
    const reply = s.post(upload(r, 0, text));
    expect(reply.error).toMatchObject({ code: 'INVALID_FIELD', field: 'base64', retryable: false });
    expect([s.g.drive, s.rows('Uploads')]).toEqual([[], []]);
  };
  test('real pictures: JPEG, progressive JPEG with a colour profile, PNG, and what the page made in Chromium and WebKit', () => {
    // Made by work/L4-1/e2e-proposed/make-photos.mjs with the code of the page, from a photo with EXIF.
    const folder = new URL('./photos/', import.meta.url);
    const page = readdirSync(folder).map((f) => [f, readFileSync(new URL(f, folder)), 'image/jpeg']);
    expect(page.map(([f]) => f)).toEqual(['chromium-large.jpg', 'chromium-little.jpg', 'webkit-large.jpg', 'webkit-little.jpg']);
    for (const [what, picture, type] of [['jpeg', jpeg, 'image/jpeg'], ['progressive', progressive, 'image/jpeg'], ['png', png, 'image/png'], ...page]) {
      const s = readyScript();
      expect(code(s.post(upload(saved(s), 0, base64(picture)))), what).toBe('OK');
      expect(files(s)[0].mimeType).toBe(type);
      expect(files(s)[0].bytes.equals(picture), what).toBe(true);
    }
  });
  test('HTML, SVG, a GIF, a program, a PDF, a WebP and broken text, all called image/jpeg: no row, no folder, no file', () => {
    const s = readyScript();
    const r = saved(s);
    const bad = ['<html><script>alert(1)</script></html>', '<svg xmlns="http://www.w3.org/2000/svg"/>', 'GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00', 'MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00', '%PDF-1.7 zebra zebra', 'RIFF\x00\x00\x00\x00WEBPVP8 ', '\xff\xd8\xff<html>zebra zebra</html>', '\xff\xd8<html>\xff zebra zebra</html>', '\x89PNG\r\n\x1a\n<html>zebra zebra</html>'];
    for (const b of bad) refused(s, r, Buffer.from(b, 'latin1').toString('base64'));
    refused(s, r, `${'A'.repeat(16)}=`);
    expect(lastLog(s).error).toBe('PHOTO');
    expect(code(s.post(upload(r)))).toBe('OK'); // the token is not used up
  });
  test('R-40: EXIF, XMP, IPTC, a comment or an unknown part, before the picture or between two scans, is refused', () => {
    const s = readyScript();
    const r = saved(s);
    refused(s, r, base64(exif));
    refused(s, r, base64(pngText));
    for (const [marker, body] of [[0xe1, 'Exif\0\0zebra'], [0xe1, 'http://ns.adobe.com/xap/1.0/\0zebra'], [0xed, 'Photoshop 3.0\0zebra'], [0xfe, 'zebra'], [0xe2, 'MPF\0zebra'], [0xeb, 'JP zebra']]) {
      const p = part(marker, body);
      refused(s, r, base64(Buffer.concat([START, p, jpeg.subarray(2)])));
      refused(s, r, base64(Buffer.concat([START, Buffer.from([0xff, 0xff]), p, jpeg.subarray(2)]))); // behind bytes that only fill
      refused(s, r, base64(Buffer.concat([jpeg.subarray(0, -2), p, jpeg.subarray(-2)])));
    }
  });
  test('a JPEG without a frame, with a false JFIF or Adobe part, and a PNG that does not start right or breaks off', () => {
    const s = readyScript();
    const r = saved(s);
    const JFIF = part(0xe0, 'JFIF\0\x01\x01\0\0\x01\0\x01\0\0');
    const SCAN = Buffer.concat([part(0xda, '\x01\x01\0\0?\0'), Buffer.from('<html>zebra</html>'), Buffer.from([0xff, 0xd9])]);
    const chunk = (name, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length); b.write(name, 4, 'latin1'); Buffer.from(body).copy(b, 8); return b; };
    const SIGN = png.subarray(0, 8);
    const bad = {
      'a scan without a frame': [START, JFIF, SCAN],
      'a scan without a frame that breaks off': [START, JFIF, SCAN.subarray(0, -2)],
      'an end without a frame': [START, JFIF, Buffer.from([0xff, 0xd9])],
      'E0 that is not JFIF': [START, part(0xe0, '<html>zebra</html>'), jpeg.subarray(2)],
      'E0 that starts like it': [START, part(0xe0, 'JFIF<html>'), jpeg.subarray(2)],
      'EE that is not Adobe': [START, part(0xee, '<html>zebra</html>'), jpeg.subarray(2)],
      'E2 that is no profile': [START, part(0xe2, 'ICC_zebra'), jpeg.subarray(2)],
      'a PNG with something before IHDR': [SIGN, chunk('gAMA', [0, 0, 0, 1]), png.subarray(8)],
      'a PNG that breaks off': [png.subarray(0, -1)],
      'a PNG without its end': [png.subarray(0, -12)],
      'a PNG with an endless part': [png.subarray(0, 33), Buffer.from([0x7f, 0xff, 0xff, 0xff]), Buffer.from('IDAT<html>')],
      'only the start of a PNG': [SIGN, Buffer.alloc(8)],
    };
    for (const [what, parts] of Object.entries(bad)) {
      const text = base64(Buffer.concat(parts));
      expect(s.post(upload(r, 0, text)).error, what).toMatchObject({ code: 'INVALID_FIELD', field: 'base64' });
      refused(s, r, text);
    }
    for (const good of [part(0xe0, 'JFXX\0\x10zebra'), part(0xee, 'Adobe\0d\0\0\0\0\x01')])
      expect(code(s.post(upload(saved(s, 1, 50 + good.length), 0, base64(Buffer.concat([START, good, jpeg.subarray(2)])))))).toBe('OK');
  });
  test('a side of 4,000 pixels passes, 4,001 does not, in both kinds', async () => {
    const plain = (width, height) => sharp({ create: { width, height, channels: 3, background: '#b5603a' } });
    for (const kind of ['jpeg', 'png']) {
      const s = readyScript();
      const r = saved(s);
      for (const [w, h] of [[4001, 2], [2, 4001]]) refused(s, r, base64(await plain(w, h)[kind]().toBuffer()));
      expect(code(s.post(upload(r, 0, base64(await plain(4000, 2)[kind]().toBuffer()))))).toBe('OK');
      expect(code(s.post(upload(r, 1, base64(await plain(2, 4000)[kind]().toBuffer()))))).toBe('OK');
    }
  });
  test('whatever hangs behind the end of the picture is not kept', () => {
    for (const picture of [jpeg, png]) {
      const s = readyScript();
      expect(code(s.post(upload(saved(s), 0, base64(Buffer.concat([picture, Buffer.from('<html>zebra</html>'), exif])))))).toBe('OK');
      expect(files(s)[0].bytes.equals(picture)).toBe(true);
    }
  });
  test('409,600 bytes pass, one more does not, and a longer text is refused before it is decoded', () => {
    const s = readyScript();
    const r = saved(s);
    const big = (n) => { const b = Buffer.alloc(n, 1); START.copy(b); part(0xc0, '\x08\0\x10\0\x10\x01').copy(b, 2); Buffer.from([0xff, 0xda, 0, 2]).copy(b, 12); return b; };
    refused(s, r, base64(big(MAX + 1)));
    refused(s, r, base64(big(MAX + 2)));
    const decode = s.ctx.Utilities.base64Decode;
    s.ctx.Utilities.base64Decode = () => { throw new Error('it was decoded'); };
    refused(s, r, base64(big(MAX + 3)));
    expect(lastLog(s).error).toBe('FIELD');
    s.ctx.Utilities.base64Decode = decode;
    expect(code(s.post(upload(r, 0, base64(big(MAX)))))).toBe('OK');
    expect(files(s)[0].bytes).toHaveLength(MAX);
  });
});

describe('R-38: one token, one photo', () => {
  test('a wrong token, one of another photo or request, an index that is not there: NOT_FOUND, and nothing is written', () => {
    const s = readyScript();
    const a = saved(s);
    const b = saved(s, 5, 1);
    const claim = s.ctx.token_('claim', a.id, '');
    const tries = [
      upload(a, 0, FIRST, { uploadToken: 'x'.repeat(22) }), upload(a, 0, FIRST, { uploadToken: a.tokens[1] }), upload(a, 0, FIRST, { uploadToken: b.tokens[0] }),
      upload(a, 0, FIRST, { requestId: b.id }), upload(a, 0, FIRST, { index: 1 }), upload(a, 0, FIRST, { uploadToken: claim }),
      upload(a, 0, FIRST, { index: 2, uploadToken: s.ctx.token_('upload', a.id, 2) }), // right, but only two photos were announced
      upload(a, 0, FIRST, { requestId: 'RQ-260101-ZZZZ', uploadToken: s.ctx.token_('upload', 'RQ-260101-ZZZZ', 0) }),
    ];
    for (const [i, m] of tries.entries()) expect(comparable(s.post(m)), i).toEqual(comparable(example('request.uploadPhoto', 'token of another request').reply));
    expect(s.post(upload(b, 0, FIRST, { index: 5 })).error).toMatchObject({ code: 'INVALID_FIELD', field: 'index' });
    expect([s.g.drive, s.rows('Uploads')]).toEqual([[], []]);
  });
  test('wrong tokens never open the Sheet, are limited, and a right one still works then', () => {
    const s = readyScript();
    const r = saved(s);
    s.g.fail.open = (tab) => { if (tab !== 'Log') throw new Error('the Sheet was opened'); };
    const codes = Array.from({ length: 31 }, () => code(s.post(upload(r, 0, FIRST, { uploadToken: 'x'.repeat(22) }))));
    expect(codes).toEqual([...Array(30).fill('NOT_FOUND'), 'RATE_LIMITED']);
    s.g.fail = {};
    expect(code(s.post(upload(r)))).toBe('OK');
  });
  test('one hour, not a second more; also for a photo that is there', () => {
    const s = readyScript();
    const r = saved(s);
    s.g.now = NOON + HOUR - 1000;
    expect(code(s.post(upload(r)))).toBe('OK');
    s.g.now = NOON + HOUR;
    expect([code(s.post(upload(r))), code(s.post(upload(r, 1)))]).toEqual(['NOT_FOUND', 'NOT_FOUND']);
    expect(files(s)).toHaveLength(1);
  });
  test('the same photo as two photos of a request is two files; a later photo may come first', () => {
    const s = readyScript();
    const r = saved(s);
    expect([code(s.post(upload(r, 1))), code(s.post(upload(r, 0)))]).toEqual(['OK', 'OK']);
    expect(files(s)).toHaveLength(2);
  });
  test('500 requests and 200 photos on one day: the caps hold, a repeat and a photo that broke off still go through', () => {
    const s = readyScript();
    const wishes = Array.from({ length: 500 }, (_, i) => i).map((i) => {
      const m = structuredClone(ASK);
      m.key = `FAKE-many-key-${String(i).padStart(8, '0')}`;
      m.payload.photoCount = 5;
      const { data } = s.post(m);
      return data && { id: data.requestId, tokens: data.uploadTokens };
    }).filter(Boolean);
    expect(wishes).toHaveLength(contract.limits['request.day'].count);
    s.g.fail['drive create'] = broken;
    expect(code(s.post(upload(wishes[99], 4)))).toBe('SERVER'); // has its row, no file yet
    s.g.fail = {};
    const all = wishes.flatMap((r) => [0, 1, 2, 3].map((i) => [r, i]));
    const codes = all.map(([r, i], n) => code(s.post(upload(r, i, small(n)))));
    expect(codes.filter((c) => c === 'OK')).toHaveLength(DAY_LIMIT - 1);
    expect(new Set(codes.slice(DAY_LIMIT - 1))).toEqual(new Set(['RATE_LIMITED']));
    expect(lastLog(s).error).toBe('PHOTO_DAY');
    expect(s.rows('Uploads')).toHaveLength(DAY_LIMIT);
    expect(code(s.post(upload(wishes[0], 0, small(0))))).toBe('OK');
    expect(code(s.post(upload(wishes[99], 4)))).toBe('OK');
    expect(files(s)).toHaveLength(DAY_LIMIT);
    s.clearCache(); // the total is counted in the Sheet
    expect(code(s.post(upload(wishes[80], 0, small(9000))))).toBe('RATE_LIMITED');
  });
});

describe('a fault, a copy or the hand of the owner in between', () => {
  for (const mode of ['before', 'after', 'copy']) {
    test(`${mode} each call to Google, then the same photo again: one request, one photo, true replies`, { timeout: 120_000 }, () => {
      const dry = readyScript();
      const planned = upload(saved(dry));
      const total = probe(dry);
      expect(dry.post(planned).ok).toBe(true);
      expect(total.calls.filter((c) => c.startsWith('Drive.'))).toHaveLength(6); // look and make: all, folder, file
      for (let k = 1; k <= total.n; k++) {
        const about = `${mode} call ${k}, ${total.calls[k - 1]}`;
        const s = readyScript();
        const r = saved(s);
        const p = probe(s);
        let copy;
        p.hook = (c) => {
          if (c.n !== k || c.when !== (mode === 'after' ? 'after' : 'before')) return;
          p.hook = null;
          if (mode !== 'copy') broken();
          const wasLocked = s.g.locked;
          copy = s.post(upload(r));
          s.g.locked = wasLocked;
        };
        const first = s.post(upload(r));
        p.hook = null;
        s.g.locked = false;
        if (!first.ok) expect(first.error, about).toMatchObject({ code: 'SERVER', retryable: true });
        const isThere = () => s.rows('Uploads').some((u) => u.fileId !== '' && files(s).some((f) => f.id === u.fileId));
        if (first.ok || copy?.ok) expect(isThere(), about).toBe(true);
        expect(code(s.post(upload(r))), about).toBe('OK');
        expect(isThere(), about).toBe(true);
        expect(s.g.driveSaves, about).toBe(3); // ever made: two folders and one file
        expect(s.rows('Uploads'), about).toHaveLength(1);
        expect(s.rows('Requests')[0].photosFolderUrl, about).toBe(`https://drive.google.com/drive/folders/${files(s)[0].parents[0]}`);
        expect(JSON.stringify([first, s.rows('Log'), s.g.console]), about).not.toContain('zebra');
      }
    });
  }
  test('Google makes the folder or the file and then reports a fault: found by its name, "saved" at once', () => {
    for (const nth of [1, 2, 3]) {
      const s = readyScript();
      const r = saved(s);
      const done = during(s, 'Drive.Files.create', 'after', broken, nth);
      expect(code(s.post(upload(r))), nth).toBe('OK');
      expect(done.yet).toBe(true);
      expect(s.g.drive).toHaveLength(3);
    }
  });
  test('from the last write on everything fails: not "saved"', () => {
    const s = readyScript();
    const r = saved(s);
    const p = probe(s);
    let isDown = false;
    p.hook = (c) => {
      if (c.name === 'Uploads.setValues' && c.when === 'before') isDown = true;
      if (isDown) broken();
    };
    expect(s.post(upload(r)).error).toMatchObject({ code: 'SERVER', retryable: true });
    expect(s.rows('Uploads')[0].fileId).toBe('');
  });
  test('the last photo of the day is let in by a copy while this one is checked: never "too many"', () => {
    const s = readyScript();
    const r = saved(s);
    for (let i = 0; i < DAY_LIMIT - 1; i++) s.seed('Uploads', { id: `RQ-${i}`, index: 0, createdAt: new Date(NOON), photoHash: 'h', fileId: 'f' });
    // The first look has found nothing. The copy is saved then, and marks the day as full at the next one.
    const done = during(s, 'Uploads.getValues', 'after', () => {
      expect(code(s.post(upload(r)))).toBe('OK');
      s.ctx.markDayFull_('photo.day', s.g.now);
    }, 2);
    expect(code(s.post(upload(r)))).toBe('OK');
    expect(done.yet).toBe(true);
    expect(files(s)).toHaveLength(1);
  });
  test('R-38: 30 copies of one photo while Drive makes the folder or the file: one file ever, and the rest "try again"', () => {
    for (const at of ['Tantu Kala photos (test)', 'jpg']) {
      const s = readyScript();
      const r = saved(s);
      const replies = [];
      s.g.fail['drive create'] = (name) => {
        if (!name.endsWith(at)) return;
        delete s.g.fail['drive create'];
        for (let i = 0; i < 30; i++) replies.push(s.post(upload(r)));
      };
      expect(code(s.post(upload(r)))).toBe('OK');
      expect(replies).toHaveLength(30);
      for (const x of replies) expect(x.error).toMatchObject({ code: 'SERVER', retryable: true });
      expect(s.rows('Log').some((l) => l.error === 'PHOTO_BUSY')).toBe(true);
      expect(s.g.driveSaves).toBe(3);
      expect(code(s.post(upload(r)))).toBe('OK');
    }
  });
  test('two different photos of one request at the same moment: one folder, and the second goes through on its next try', () => {
    const s = readyScript();
    const r = saved(s);
    let other;
    s.g.fail['drive create'] = (name) => { if (name === r.id) { delete s.g.fail['drive create']; other = s.post(upload(r, 1)); } };
    expect(code(s.post(upload(r)))).toBe('OK');
    expect(other.error).toMatchObject({ code: 'SERVER', retryable: true });
    expect(code(s.post(upload(r, 1)))).toBe('OK');
    expect(folders(s)).toHaveLength(2);
    expect(s.g.driveSaves).toBe(4);
  });
  test('a copy that takes the turn while this one waits for the lock: this one makes nothing', () => {
    const s = readyScript();
    const r = saved(s);
    let copy;
    const done = during(s, 'LockService.getScriptLock', 'before', () => {
      // The copy is at work when the first one gets the lock: its mark is there and its row too.
      s.g.fail['drive list'] = broken;
      copy = s.post(upload(r));
      s.g.fail = {};
      s.ctx.takeTurn_({ id: r.id });
    });
    expect(s.post(upload(r)).error).toMatchObject({ code: 'SERVER', retryable: true });
    expect([done.yet, code(copy), lastLog(s).error]).toEqual([true, 'SERVER', 'PHOTO_BUSY']);
    expect(s.g.driveSaves).toBe(0);
  });
  test('copies that come while a photo is at work leave the lock alone', () => {
    const s = readyScript();
    const r = saved(s);
    s.ctx.takeTurn_({ id: r.id });
    s.g.ops.length = 0;
    for (let i = 0; i < 5; i++) expect(code(s.post(upload(r)))).toBe('SERVER');
    expect(s.g.ops).not.toContain('lock');
  });
  test('the row names a file that is not this photo: the own file stays', () => {
    const s = readyScript();
    const r = saved(s);
    s.g.fail['drive create'] = (name) => { if (name.endsWith('.jpg')) s.setCell('Uploads', 0, 'fileId', 'typed-by-hand'); };
    s.post(upload(r));
    expect(files(s)).toHaveLength(1);
  });
  test('a folder of somebody else with the same name is not used', () => {
    const s = readyScript();
    s.g.drive.push({ id: 'evilFolder', name: 'Tantu Kala photos (test)', mimeType: 'application/vnd.google-apps.folder', parents: ['x'], trashed: false, owner: 'other', bytes: null });
    s.post(upload(saved(s)));
    expect(folders(s).filter((f) => f.parents.includes('evilFolder'))).toEqual([]);
    expect(folders(s)).toHaveLength(3);
  });
  test('another request does not wait, and a photo that broke off does not hold the next try back', () => {
    const s = readyScript();
    const [a, b] = [saved(s), saved(s, 2, 1)];
    s.post(upload(a));
    let other;
    s.g.fail['drive create'] = () => { delete s.g.fail['drive create']; other = s.post(upload(b)); broken(); };
    expect(code(s.post(upload(a, 1)))).toBe('SERVER');
    expect(code(other)).toBe('OK');
    expect(code(s.post(upload(a, 1)))).toBe('OK'); // at once, no two minutes
  });
  test('a run that was killed holds the request for two minutes, not longer', () => {
    const s = readyScript();
    const r = saved(s);
    const p = probe(s);
    let isDead = false;
    p.hook = (c) => { if (c.name === 'Drive.Files.create') isDead = true; if (isDead) broken(); };
    s.post(upload(r));
    p.hook = null;
    s.g.now += MINUTE;
    expect(lastLog(s)?.error).not.toBe('PHOTO_BUSY');
    expect(code(s.post(upload(r)))).toBe('SERVER');
    expect(lastLog(s).error).toBe('PHOTO_BUSY');
    s.g.now += MINUTE;
    expect(code(s.post(upload(r)))).toBe('OK');
    expect(s.g.driveSaves).toBe(3);
  });
  describe('the cache loses the mark', () => {
    test('it keeps nothing at all: no photo is made and none is said to be saved', () => {
      const s = readyScript();
      const r = saved(s);
      const { getScriptCache } = s.ctx.CacheService;
      s.ctx.CacheService.getScriptCache = () => ({ ...getScriptCache(), put: () => {} });
      for (let i = 0; i < 20; i++) expect(s.post(upload(r)).error).toMatchObject({ code: 'SERVER', retryable: true });
      expect(s.g.driveSaves).toBe(0);
    });
    test('it is emptied while a file is made, 10 times over: one more file each time at most, all but one removed for good', () => {
      const s = readyScript();
      const r = saved(s);
      let depth = 0;
      s.g.fail['drive create'] = (name) => {
        if (!name.endsWith('.jpg') || depth === 10) return;
        depth++;
        s.clearCache();
        expect(code(s.post(upload(r)))).toBe('OK');
      };
      expect(code(s.post(upload(r)))).toBe('OK');
      expect(depth).toBe(10);
      expect(s.g.driveSaves).toBe(2 + 11);
      expect(s.g.drive.filter((f) => f.bytes)).toHaveLength(1); // the bin is empty too
      expect(s.rows('Uploads')).toMatchObject([{ fileId: files(s)[0].id }]);
    });
    test('emptied before the file: the run stops and makes none', () => {
      const s = readyScript();
      const r = saved(s);
      s.g.fail['drive list'] = () => s.clearCache();
      expect(s.post(upload(r)).error).toMatchObject({ code: 'SERVER', retryable: true });
      expect(s.g.driveSaves).toBe(0);
    });
  });
  test('REQUESTS_OPEN is not true: a new photo is refused for good, one that has its row is finished, one that is there is ok', () => {
    const s = readyScript();
    const r = saved(s, 3);
    s.post(upload(r, 0));
    s.g.fail['drive create'] = broken;
    s.post(upload(r, 1));
    s.g.fail = {};
    s.g.props.REQUESTS_OPEN = 'false';
    expect([code(s.post(upload(r, 0))), code(s.post(upload(r, 1)))]).toEqual(['OK', 'OK']);
    expect(s.post(upload(r, 2)).error).toMatchObject({ code: 'SERVER', retryable: false });
    expect(lastLog(s).error).toBe('CLOSED');
    expect(files(s)).toHaveLength(2);
  });
  test('Drive is full all day: "try again" each time, nothing said to be saved, and the night names the photo', () => {
    const s = shop();
    const r = saved(s);
    s.g.fail['drive create'] = broken;
    for (let i = 0; i < 3; i++) expect(s.post(upload(r, 1)).error).toMatchObject({ code: 'SERVER', retryable: true });
    expect(lastLog(s).error).toBe('DRIVE');
    expect(s.rows('Uploads')).toHaveLength(1);
    s.g.mail.length = 0;
    s.g.now += 11 * HOUR;
    s.ctx.nightlyJob();
    expect(s.g.mail).toHaveLength(1);
    expect(s.g.mail[0][0]).toBe(OWNER);
    expect(s.g.mail[0][2]).toContain(`A photo that was not saved. Ask the customer to send it on WhatsApp (1)\n- ${r.id}, photo 2\n`);
  });
  test('the list of the morning names the new request; the night has nothing to say when all photos arrived', () => {
    const s = shop();
    const r = saved(s);
    for (const i of [0, 1]) s.post(upload(r, i));
    s.g.mail.length = 0;
    s.g.now += 11 * HOUR;
    s.ctx.nightlyJob();
    expect(s.g.mail).toEqual([]);
    s.g.now += 10 * HOUR;
    s.ctx.dailyJob();
    expect(s.g.mail[0][2]).toContain(`Requests without an answer (1)\n- ${r.id}, custom, 2026-01-01 12:00\n`);
  });
  const flip = (s, tab) => { const { rows } = s.sheet(tab); rows.push(...rows.splice(1).reverse()); };
  test('the owner sorts both tabs while Drive works: link and file stand in the right rows', () => {
    const s = readyScript();
    const a = saved(s, 1);
    const b = saved(s, 1, 1);
    s.post(upload(a));
    s.g.fail['drive create'] = (name) => { if (name.endsWith('.jpg')) { flip(s, 'Requests'); flip(s, 'Uploads'); } };
    expect(code(s.post(upload(b)))).toBe('OK');
    for (const r of [a, b]) {
      const file = files(s).find((f) => f.name.startsWith(r.id));
      expect(s.rows('Uploads').find((u) => u.id === r.id).fileId).toBe(file.id);
      expect(s.rows('Requests').find((u) => u.id === r.id).photosFolderUrl).toContain(file.parents[0]);
    }
  });
  test('the owner sorts in the moment of the write: never "saved" while its own row is empty, and the next try puts it right', () => {
    for (const tab of ['Requests', 'Uploads']) {
      const s = readyScript();
      const a = saved(s, 1);
      const b = saved(s, 1, 1);
      s.g.fail['drive create'] = broken;
      s.post(upload(a)); // its row has no file yet
      s.g.fail = {};
      const done = during(s, `${tab}.setValues`, 'before', () => flip(s, tab));
      expect(s.post(upload(b)).error).toMatchObject({ code: 'SERVER', retryable: true });
      expect(done.yet).toBe(true);
      expect(lastLog(s).error).toBe('PHOTO_MOVED');
      expect(code(s.post(upload(b)))).toBe('OK');
      expect(files(s)).toHaveLength(1);
      expect(s.rows('Uploads').find((u) => u.id === b.id).fileId).toBe(files(s)[0].id);
    }
  });
  test('the owner deletes the request meanwhile: not found, and no row of another request changes', () => {
    const s = readyScript();
    const a = saved(s, 1);
    saved(s, 1, 1);
    s.g.fail['drive create'] = (name) => { if (name.endsWith('.jpg')) s.sheet('Requests').rows.splice(1, 1); };
    expect(code(s.post(upload(a)))).toBe('NOT_FOUND');
    expect(lastLog(s).error).toBe('NO_REQUEST');
    expect(s.rows('Requests')).toMatchObject([{ photosFolderUrl: '' }]);
    expect(files(s)).toEqual([]); // a photo of a request that is gone does not stay behind
  });
  test('a missing Uploads tab, or a script without its secret: refused before Drive is touched', () => {
    const s = readyScript();
    const r = saved(s);
    s.g.props.PAY_TOKEN_SECRET = '';
    expect(s.post(upload(r)).error).toMatchObject({ code: 'SERVER', retryable: false });
    s.g.props.PAY_TOKEN_SECRET = SETUP.PAY_TOKEN_SECRET;
    s.sheet('Uploads').rows[0][1] = 'moved';
    expect(s.post(upload(r)).error).toMatchObject({ code: 'SERVER', retryable: false });
    expect(lastLog(s).error).toBe('SETUP');
    expect(s.g.drive).toEqual([]);
  });
});
