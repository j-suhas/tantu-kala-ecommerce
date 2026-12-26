// Serves built folders the way the host does for speed: text compressed with brotli, pictures and fonts as they are.
// node work/NFR-PASS/measure/serve.mjs dist:4551 uat/nfr-many-23:4552   (folder:port, any number)
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
const TEXT = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.xml', '.txt', '.svg']);
const cache = new Map();

for (const arg of process.argv.slice(2)) {
  const [dir, port] = arg.split(':');
  createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (path.includes('..')) return res.writeHead(403).end();
    let file = join(dir, path);
    let status = 200;
    try {
      if (statSync(file).isDirectory()) file = join(file, 'index.html');
      statSync(file);
    } catch {
      file = join(dir, '404.html');
      status = 404;
    }
    const ext = extname(file).toLowerCase();
    const zip = TEXT.has(ext) && /\bbr\b/.test(req.headers['accept-encoding'] ?? '');
    const key = `${file}|${zip}`;
    if (!cache.has(key)) cache.set(key, zip ? brotliCompressSync(readFileSync(file)) : readFileSync(file));
    const body = cache.get(key);
    res.writeHead(status, { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'content-length': body.length, ...(zip ? { 'content-encoding': 'br' } : {}) });
    res.end(body);
  }).listen(Number(port), '127.0.0.1', () => console.log(`${dir} on ${port}`));
}
