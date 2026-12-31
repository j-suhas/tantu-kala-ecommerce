// node broken-build.mjs <throwaway shop>: a build after the last row of Publish log was changed, is gone, or the script gives no answer. The finished site must stay.
import { createServer } from 'node:http'; import { spawn } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { join } from 'node:path';
import { shop, start, setValue, HOOK } from '../../../../tests/gs/publish-kit.mjs'; import { SETUP } from '../../../../tests/gs/harness.mjs';
const T = process.argv[2]; const s = shop({ now: Date.now() }); console.log(start(s, 'publishSite', 'YES').slice(0, 60));
let mode = 'ok'; const web = createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; if (mode === 'html') return r.end('<html>Sorry, unable to open the file</html>'); if (mode === 'dead') return q.socket.destroy(); r.end(JSON.stringify(s.post(b))); }).listen(9047, '127.0.0.1');
const pull = () => new Promise((ok) => { const c = spawn(process.execPath, ['scripts/pull-site-data.mjs'], { cwd: T, env: { ...process.env, BUILD_TOKEN: SETUP.BUILD_TOKEN, PUBLIC_API_URL: 'http://localhost:9047/exec', PUBLIC_SITE_URL: 'http://localhost:4581' } }); let t = ''; c.stdout.on('data', (d) => (t += d)); c.stderr.on('data', (d) => (t += d)); c.on('exit', (code) => ok(`${code} ${t.trim().replace(/\n+/g, ' | ')}`)); });
const before = readFileSync(join(T, 'uat/A/pricing.json'), 'utf8');
console.log('good:', await pull()); const rows = s.sheet('Publish log').rows; const at = rows[0].indexOf('snapshot'); const was = rows.at(-1)[at];
rows.at(-1)[at] = was.replace('"standard":89', '"standard":8'); console.log('\nsnapshot changed:', await pull()); rows.at(-1)[at] = was.slice(0, -5); console.log('\nsnapshot cut:', await pull()); rows.at(-1)[at] = was;
setValue(s, 'shipping.standard', '₹99'); console.log('\nbroken value in Settings, not published:', await pull());
const row = rows.pop(); console.log('\nrow deleted:', await pull()); rows.push(row); mode = 'html'; console.log('\nGoogle gives a page:', await pull()); mode = 'dead'; console.log('\nno answer:', await pull());
console.log('\nthe finished site is as before:', before === readFileSync(join(T, 'uat/A/pricing.json'), 'utf8')); web.close();
