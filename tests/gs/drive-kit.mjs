// What the backup and "Erase a customer" need besides the stand-ins of harness.mjs (ROB-1): zip files, MD5, and
// Drive.Files.get and update. As strict as Google: unzip wants a zip by its type, Drive says "File not found",
// a folder takes its files along, and nothing of this happens while the lock is held.
import { createHash } from 'node:crypto';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

/** { name: text } to the bytes of a zip file. */
export function zipOf(files) {
  const parts = [];
  const index = [];
  let at = 0;
  for (const [name, text] of files) {
    const [n, raw] = [Buffer.from(name), Buffer.from(text)];
    const body = deflateRawSync(raw);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(8, 8);
    head.writeUInt16LE(0x21, 12);
    head.writeUInt32LE(crc32(raw), 14);
    head.writeUInt32LE(body.length, 18);
    head.writeUInt32LE(raw.length, 22);
    head.writeUInt16LE(n.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    head.copy(entry, 6, 4, 30);
    entry.writeUInt32LE(at, 42);
    index.push(entry, n);
    parts.push(head, n, body);
    at += 30 + n.length + body.length;
  }
  const list = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, list, end]);
}

/** The files of a zip, as [name, text]. Throws when a byte is wrong. */
export function unzipped(bytes) {
  const b = Buffer.from(bytes);
  const end = b.lastIndexOf(Buffer.from('504b0506', 'hex'));
  if (end === -1) throw new Error('harness: Invalid argument: no zip file');
  let at = b.readUInt32LE(end + 16);
  return Array.from({ length: b.readUInt16LE(end + 10) }, () => {
    const [size, nameSize, extra, note, start] = [b.readUInt32LE(at + 20), b.readUInt16LE(at + 28), b.readUInt16LE(at + 30), b.readUInt16LE(at + 32), b.readUInt32LE(at + 42)];
    const name = b.toString('utf8', at + 46, at + 46 + nameSize);
    const from = start + 30 + b.readUInt16LE(start + 26) + b.readUInt16LE(start + 28);
    const raw = inflateRawSync(b.subarray(from, from + size));
    if (crc32(raw) !== b.readUInt32LE(at + 16)) throw new Error('harness: a file in the zip is damaged');
    at += 46 + nameSize + extra + note;
    return [name, raw.toString('utf8')];
  });
}

const ZIP = 'application/zip';
const blob = (bytes, type, name) => ({
  bytes: typeof bytes === 'string' ? Buffer.from(bytes) : bytes,
  type,
  name,
  getName: () => name,
  getBytes() { return Array.from(this.bytes, (x) => (x > 127 ? x - 256 : x)); },
  getDataAsString() { return Buffer.from(this.bytes).toString('utf8'); },
  setContentType(t) { this.type = t; return this; },
});

/** Adds these services to a script of the harness. */
export function withDrive(s) {
  if (s.ctx.Utilities.zip) return s;
  const { Utilities, Drive } = s.ctx;
  const { g } = s;
  const old = { digest: Utilities.computeDigest, list: Drive.Files.list, remove: Drive.Files.remove };
  const op = (name, detail) => {
    if (g.locked) throw new Error(`harness: ${name} while holding the lock`);
    g.fail[name]?.(detail);
    g.ops.push(`${name} ${detail}`);
  };
  const file = (id) => {
    const f = g.drive.find((x) => x.id === id);
    if (!f) throw new Error(`GoogleJsonResponseException: API call to drive.files.get failed with error: File not found: ${id}.`);
    return f;
  };
  Utilities.DigestAlgorithm.MD5 = 'md5';
  Utilities.computeDigest = (how, v, charset) =>
    how === 'md5' ? [...createHash('md5').update(Buffer.from(v.map((b) => b & 255))).digest()].map((b) => (b > 127 ? b - 256 : b)) : old.digest(how, v, charset);
  Utilities.newBlob = blob;
  Utilities.zip = (blobs, name) => {
    const names = blobs.map((b) => b.name);
    if (new Set(names).size !== names.length) throw new Error('harness: two files of one name in a zip');
    return blob(zipOf(blobs.map((b) => [b.name, Buffer.from(b.bytes)])), ZIP, name);
  };
  Utilities.unzip = (b) => {
    if (b.type !== ZIP) throw new Error('harness: Invalid argument');
    return unzipped(b.bytes).map(([name, text]) => blob(text, 'text/xml', name));
  };
  Drive.Files.list = (options) => {
    const { files } = old.list(options);
    return { files: files.map(({ id }) => ({ id, name: file(id).name })) };
  };
  Drive.Files.get = (id, options) => {
    op('drive get', id);
    const f = file(id);
    const all = { id, name: f.name, md5Checksum: f.bytes && createHash('md5').update(f.bytes).digest('hex') };
    return Object.fromEntries(options.fields.split(',').map((k) => {
      if (!Object.hasOwn(all, k)) throw new Error(`harness: Drive.get with ${k}`);
      return [k, all[k]];
    }));
  };
  Drive.Files.update = (item, id) => {
    op('drive update', id);
    Object.assign(file(id), item);
  };
  Drive.Files.remove = (id) => {
    file(id); // the same words for a file that is gone
    old.remove(id);
    for (let gone; (gone = g.drive.find((f) => f.parents.some((p) => p !== 'root' && !g.drive.some((x) => x.id === p)))); ) g.drive.splice(g.drive.indexOf(gone), 1);
  };
  return s;
}

/** From here on the menu is used by the account that set up the daily jobs: Google shows a script no triggers of others. */
export function asKeeper(s) {
  s.g.triggers.push({ api: { getHandlerFunction: () => 'nightlyJob' } });
  return s;
}

/**
 * Starts a menu item as Google does: a run of its own, with dialogs. harness.mjs does that for the items on its
 * list, and the new ones come on it only with the lead's patch, so this one goes in through a door that is there.
 */
export function choose(s, item, ...answers) {
  const old = s.ctx.publishTask_;
  s.g.answers = answers;
  s.g.dialogs.length = 0;
  s.ctx.publishTask_ = () => {
    s.ctx.publishTask_ = old;
    s.ctx[item]();
  };
  try { s.ctx.isItLive(); } finally { s.ctx.publishTask_ = old; }
  return s.g.dialogs.at(-1)?.text ?? '';
}

/** probe() of harness.mjs, for calls on the sheets of getSheets() too: that one does not look into a list. */
export function probeAll(s) {
  const p = { calls: [], hook: null };
  const isService = (r) => r && typeof r === 'object' && !Array.isArray(r) && Object.values(r).some((x) => typeof x === 'function');
  const wrap = (target, label) =>
    new Proxy(target, {
      get(t, k) {
        const v = t[k];
        if (typeof v !== 'function') return isService(v) ? wrap(v, `${label}.${String(k)}`) : v;
        return (...a) => {
          const name = `${label}.${String(k)}`;
          const n = p.calls.push(name);
          p.hook?.({ n, name, when: 'before' });
          const r = v.apply(t, a);
          p.hook?.({ n, name, when: 'after' });
          const next = (x) => (isService(x) ? wrap(x, x.getSheet ? x.getSheet().getName() : x.getLastRow ? x.getName() : k) : x);
          return Array.isArray(r) && r.some(isService) ? r.map(next) : next(r);
        };
      },
    });
  for (const n of ['SpreadsheetApp', 'CacheService', 'LockService', 'PropertiesService', 'Drive', 'Utilities']) s.ctx[n] = wrap(s.ctx[n], n);
  return p;
}
