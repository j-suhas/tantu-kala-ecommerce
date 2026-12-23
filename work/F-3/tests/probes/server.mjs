// Probe helper (tk-test-device, F-3): static server for dist/ that applies public/_headers,
// so the Content-Security-Policy is enforced like on Cloudflare.
// Usage: node server.mjs <dist dir> <port>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2]);
const port = Number(process.argv[3] || 4375);
const headersTxt = fs.readFileSync(path.join(root, '_headers'), 'utf8');
const hdrs = {};
for (const line of headersTxt.split('\n')) {
  const m = line.match(/^\s+([A-Za-z-]+):\s*(.*)$/);
  if (m) hdrs[m[1]] = m[2].trim();
}
// upgrade-insecure-requests would break http://localhost; every other CSP part stays.
if (hdrs['Content-Security-Policy']) {
  hdrs['Content-Security-Policy'] = hdrs['Content-Security-Policy'].replace('; upgrade-insecure-requests', '');
}
delete hdrs['Strict-Transport-Security'];
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
};
http
  .createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(root, p);
    if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
    let status = 200;
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { f = path.join(root, '404.html'); status = 404; }
    const h = { ...hdrs, 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Content-Length': fs.statSync(f).size };
    res.writeHead(status, h);
    fs.createReadStream(f).pipe(res);
  })
  .listen(port, '127.0.0.1', () => console.log('listening', port));
