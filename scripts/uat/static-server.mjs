// Serves a built site folder for phone testing (THREATS R-60) and for browser tests in CI. Unlike the
// development server it can only read files inside that folder: no /@fs/, no image endpoint, no source
// files. Test-only.
import { createServer } from 'node:http';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, join, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

export function createStaticServer(root) {
  const base = realpathSync(root);

  // The real path of a file inside `base`, or null. A symlink that leads out is refused too.
  const fileInside = (path) => {
    try {
      let file = realpathSync(path);
      if (statSync(file).isDirectory()) file = realpathSync(join(file, 'index.html'));
      return file.startsWith(base + sep) && statSync(file).isFile() ? file : null;
    } catch {
      return null;
    }
  };

  return createServer((req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const refuse = (status) => send(status, TYPES['.txt'], 'refused');
    if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(405);

    let path;
    try {
      path = decodeURIComponent(req.url.split('?')[0]);
    } catch {
      return refuse(400);
    }
    // No "..", no Windows separators, no drive letters or file streams, no NUL.
    if (/[\\:\0]/.test(path) || path.split('/').includes('..')) return refuse(403);

    const file = fileInside(join(base, path));
    if (file) return send(200, TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', readFileSync(file));
    const notFound = fileInside(join(base, '404.html'));
    return notFound ? send(404, TYPES['.html'], readFileSync(notFound)) : refuse(404);
  });
}
