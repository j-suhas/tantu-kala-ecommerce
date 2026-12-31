// node guide.mjs <throwaway shop>: does what docs/v2/guides/ADD-CONTENT.md says, with its own examples, and shows what each command answers.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const T = process.argv[2]; const sharp = createRequire(join(T, 'package.json'))('sharp');
const guide = readFileSync(join(T, 'docs/v2/guides/ADD-CONTENT.md'), 'utf8');
const npm = (cmd, n = 14) => { const r = spawnSync(cmd, { cwd: T, shell: true, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } }); console.log(`\n$ ${cmd}  -> ${r.status}\n` + (r.stdout + r.stderr).trim().split('\n').slice(-n).join('\n')); return r.status; };
const blocks = [...guide.matchAll(/```json (example \w+)\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[2]));
console.log('examples', blocks.map((b) => b.slug));
const file = join(T, 'src/data/products.json');
mkdirSync(join(T, 'image-masters'), { recursive: true });
const photo = (name, w = 3000, h = 2250, bg = '#7aa0c8') => sharp({ create: { width: w, height: h, channels: 3, background: bg } }).jpeg().toFile(join(T, 'image-masters', name));
const add = (...p) => { const t = readFileSync(file, 'utf8').trimEnd(); writeFileSync(file, t.replace(/\}\s*\]$/, '},\n' + p.map((x) => JSON.stringify(x, null, 2)).join(',\n') + '\n]\n')); };
console.log('--- 1. the first example, before any photo'); add(blocks[0]); npm('npm run check:content', 8);
console.log('--- 2. photos, as told'); await photo('example-blue-flower-rakhi.jpg'); await photo('example-blue-flower-rakhi-side.jpg', 2250, 3000);
npm('npm run optimize', 12); npm('npm run check:content', 5);
console.log('--- 3. the set and the personalised piece'); add(...blocks.slice(1)); await photo('example-red-flower-rakhi.jpg', 3000, 2250, '#c04040'); await photo('example-rakhi-pair-set.jpg'); await photo('example-initials-keyring.jpg'); npm('npm run optimize', 6); npm('npm run check:content', 5);
