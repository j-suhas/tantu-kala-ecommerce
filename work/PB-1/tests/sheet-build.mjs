// Runs `npm run build` against a made-up order script on this computer, then looks at dist/.
// node work/PB-1/tests/sheet-build.mjs   (2 minutes; leaves src/data/generated/site-data.json for the state checks)
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { load } from '../../../tests/contracts/load.mjs';

const TOKEN = 'FAKE-build-token_0-9-Zz';
const reply = structuredClone(load('site.export').cases[0].reply);
reply.data.settings.shipping = { standard: 131, freeAbove: 777 };
reply.data.settings.offers.auto = [{ minGoods: 500, percentOff: 20, label: '20% "off" & more\' onload=x' }];
reply.data.reviews = Array.from({ length: 500 }, (_, i) => ({
  productSlug: 'sample-rakhi-red', rating: 5, date: '2026-01-01', displayName: 'Zqname',
  text: `Zqreview ${i} </script><script>alert(1)</script>`,
}));
const server = createServer((q, r) => q.resume().on('end', () => r.end(JSON.stringify(reply))));
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const env = { ...process.env, BUILD_TOKEN: TOKEN, PUBLIC_API_URL: `http://127.0.0.1:${server.address().port}/s/LOCAL/exec` };
let out = '';
const child = spawn('npm run build', { env, shell: true });
child.stdout.on('data', (d) => (out += d));
child.stderr.on('data', (d) => (out += d));
const code = await new Promise((ok) => child.on('close', ok));
server.close();
console.log('exit', code, '| token in output:', out.includes(TOKEN));
console.log(out.split('\n').filter((l) => /Site data|check-|WARNING|STOPPED|^\s+- /.test(l)).join('\n'));
const seen = {};
for (const f of readdirSync('dist', { recursive: true })) {
  const path = join('dist', f);
  if (!statSync(path).isFile()) continue;
  const text = readFileSync(path, 'latin1');
  for (const [name, needle] of Object.entries({ token: TOKEN, tokenBase64: Buffer.from(TOKEN).toString('base64').slice(0, 20), review: 'Zqreview', reviewer: 'Zqname', 'local script': '/s/LOCAL/' })) {
    if (text.includes(needle)) (seen[name] ??= []).push(f);
  }
}
console.log('found in dist:', seen);
const { settings } = JSON.parse(readFileSync('dist/pricing.json', 'utf8'));
console.log(JSON.stringify(settings.shipping), JSON.stringify(settings.offers.auto));
const { gitSha, ...build } = JSON.parse(readFileSync('dist/build.json', 'utf8'));
console.log(build);
