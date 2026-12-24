// The real command against a server that never answers: total time, and a stop half way.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const s = createServer((q) => q.resume()); await new Promise((k) => s.listen(0, '127.0.0.1', k));
const run = (killAfter) => new Promise((done) => {
  const root = mkdtempSync(join(tmpdir(), 'pb1b-')); const file = join(root, 'src/data/generated/site-data.json');
  mkdirSync(join(root, 'src/data/generated'), { recursive: true }); writeFileSync(file, '{"old":1}');
  const t = performance.now();
  const c = spawn(process.execPath, ['scripts/pull-site-data.mjs', '--root', root], { env: { ...process.env, BUILD_TOKEN: 'FAKE-build-token-00001', PUBLIC_API_URL: `http://127.0.0.1:${s.address().port}/x` } });
  if (killAfter) setTimeout(() => c.kill(), killAfter);
  c.on('close', (code) => { console.log(killAfter ? 'killed half way' : 'never answers', '| exit', code, '|', Math.round((performance.now() - t) / 1000), 's | file:', existsSync(file) ? JSON.parse(readFileSync(file)).source ?? 'OLD DATA' : 'none'); rmSync(root, { recursive: true, force: true }); done(); });
});
await Promise.all([run(0), run(6000)]); s.closeAllConnections(); s.close();
