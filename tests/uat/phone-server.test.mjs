// CI-E2E / THREATS R-60: `npm run uat:phone` is open to the whole Wi-Fi, so it serves the built site
// and nothing outside it. The first test attacks the file server; the second starts the real command
// (on 127.0.0.1) and asks it for an image outside the site, as a stranger on the network would.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const repo = process.cwd();
const outsideImage = join(repo, 'public', 'icon-512.png'); // a real image the site's build folder does not reach by path

// Sends the path exactly as written: fetch() would tidy "../" away before it leaves.
const get = (port, path, method = 'GET') =>
  new Promise((ok, fail) => {
    const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => ok({ status: res.statusCode, type: res.headers['content-type'] ?? '', body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', fail);
    req.end();
  });

const silent = async (port) =>
  (await Promise.all(['127.0.0.1', '::1'].map((host) => new Promise((ok) => {
    const socket = connect({ port, host });
    socket.once('connect', () => (socket.destroy(), ok(false)));
    socket.once('error', () => ok(true));
  })))).every(Boolean);

// High slots: parallel worktrees use the low ones. Only one whose two ports answer nobody, so two runs
// that draw the same number do not test each other's server.
const HIGH = Array.from({ length: 20 }, (_, i) => 30 + i);
const freeSlot = async (slots) => {
  for (const slot of slots) if ((await silent(4321 + slot * 10)) && (await silent(8787 + slot * 10))) return slot;
  throw new Error(`no free test slot among ${slots.join(', ')}`);
};
const shuffled = () => HIGH.map((s) => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s);

test('a slot that another run is using is not picked', async () => {
  const busy = await freeSlot(shuffled());
  const other = createServer();
  await new Promise((ok) => other.listen(4321 + busy * 10, '127.0.0.1', ok));
  try {
    assert.notEqual(await freeSlot([busy, ...shuffled().filter((s) => s !== busy)]), busy);
  } finally {
    other.close();
  }
});

test('a build that could send an order anywhere but the local fake is not served', async () => {
  const { serveBuiltSite } = await import('../../scripts/uat/built-site.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'tk-built-'));
  const fake = 'http://127.0.0.1:8787/exec';
  // Put together here so no file in the repo holds something that reads like a real script address.
  const real = ['https://script.google.com/', 'macros/s/', 'x'.repeat(40), '/exec'].join('');
  // Closed at once: a server that starts when it should have been refused must fail the test, not hang it.
  const serve = async () => (await serveBuiltSite({ dir, webhookUrl: fake, port: 0, host: '127.0.0.1' })).close();
  try {
    mkdirSync(join(dir, '_astro'));
    writeFileSync(join(dir, 'index.html'), '<p>hi</p>');
    await assert.rejects(serve(), /does not point at the local fake sheet/);
    writeFileSync(join(dir, '_astro', 'cart.js'), `send("${fake}")`);
    writeFileSync(join(dir, '_astro', 'other.js'), `send("${real}")`);
    await assert.rejects(serve(), /points at the real order script/);
    rmSync(join(dir, '_astro', 'other.js'));
    await serve();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('R-60: the file server answers only for files inside the site folder', async () => {
  const { createStaticServer } = await import('../../scripts/uat/static-server.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'tk-static-'));
  const site = join(dir, 'site');
  mkdirSync(join(site, 'shop'), { recursive: true });
  mkdirSync(join(dir, 'site-next-door'));
  writeFileSync(join(site, 'index.html'), 'HOME');
  writeFileSync(join(site, 'shop', 'index.html'), 'SHOP');
  writeFileSync(join(site, '404.html'), 'NOT FOUND PAGE');
  writeFileSync(join(site, 'a b.webp'), 'INSIDE');
  writeFileSync(join(dir, 'secret.png'), 'SECRET');
  writeFileSync(join(dir, 'site-next-door', 'secret.png'), 'SECRET');
  // A link inside the site that leads out of it (a junction needs no rights on Windows).
  symlinkSync(join(dir, 'site-next-door'), join(site, 'link'), 'junction');
  const server = createStaticServer(site);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  try {
    assert.equal((await get(port, '/')).body, 'HOME');
    assert.equal((await get(port, '/shop')).body, 'SHOP');
    assert.equal((await get(port, '/shop/?material=rakhi')).body, 'SHOP');
    assert.deepEqual(await get(port, '/a%20b.webp'), { status: 200, type: 'image/webp', body: 'INSIDE' });
    const missing = await get(port, '/nothing-here/');
    assert.deepEqual([missing.status, missing.body], [404, 'NOT FOUND PAGE']);
    assert.equal((await get(port, '/', 'POST')).status, 405);

    const absolute = join(dir, 'secret.png').replace(/\\/g, '/');
    for (const path of [
      '/../secret.png',
      '/shop/../../secret.png',
      '/%2e%2e/secret.png',
      '/..%2fsecret.png',
      '/..%5csecret.png',
      '/..\\secret.png',
      '/../site-next-door/secret.png',
      '/link/secret.png',
      `/${absolute}`,
      `//${absolute}`,
      `/@fs/${absolute}`,
      `/_image?href=/@fs/${absolute}&f=png`,
      '/%00',
      '/%',
      '/index.html::$DATA',
      '/nul',
    ]) {
      const res = await get(port, path);
      assert.ok([400, 403, 404].includes(res.status), `${path} answered ${res.status}`);
      assert.ok(!res.body.includes('SECRET'), `${path} read a file outside the site`);
    }
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('R-60: uat:phone serves the built site and refuses an image path outside it', { timeout: 300_000 }, async () => {
  const slot = await freeSlot(shuffled());
  const sitePort = 4321 + slot * 10;
  const fakePort = 8787 + slot * 10;
  const child = spawn(process.execPath, ['scripts/uat/uat.mjs', '--phone', '--ci', '--offline'], {
    cwd: repo,
    env: { ...process.env, TK_UAT_SLOT: String(slot), TK_UAT_LAN: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  try {
    let home;
    for (let i = 0; i < 1200 && !home; i++) {
      assert.equal(child.exitCode, null, `uat.mjs stopped early:\n${log}`);
      home = await get(sitePort, '/').catch(() => null);
      if (!home) await new Promise((ok) => setTimeout(ok, 250));
    }
    assert.ok(home, `the site never answered:\n${log}`);
    assert.equal(home.status, 200);
    assert.doesNotMatch(home.body, /@vite\/client/, 'this is the development server');

    const file = outsideImage.replace(/\\/g, '/').replace(/^\//, '');
    for (const path of [`/@fs/${file}`, `/_image?href=/@fs/${file}&w=64&f=png`, '/../../public/icon-512.png', '/..%5c..%5cpublic%5cicon-512.png']) {
      const res = await get(sitePort, path);
      assert.ok([403, 404].includes(res.status), `${path} answered ${res.status}`);
      assert.doesNotMatch(res.type, /^image\//, path);
    }

    // The cart code the phone gets sends orders to the fake on this slot, and to no other.
    // Most of it loads later, so the files that a script names are read too.
    const todo = [(await get(sitePort, '/cart/')).body];
    const read = new Set();
    const found = new Set();
    while (todo.length) {
      const code = todo.pop();
      for (const [address] of code.matchAll(/http:\/\/[\w.]+:\d+\/exec/g)) found.add(address);
      for (const [name] of code.matchAll(/[\w.-]+\.js(?=["'`])/g)) {
        if (read.has(name)) continue;
        read.add(name);
        const file = await get(sitePort, `/_astro/${name}`);
        if (file.status === 200) todo.push(file.body);
      }
    }
    const sheets = [...found];
    assert.deepEqual(sheets, [`http://127.0.0.1:${fakePort}/exec`]);

    // The same local fake as before, on the same port.
    const fake = await get(fakePort, '/api/state');
    assert.equal(fake.status, 200);
    assert.deepEqual(JSON.parse(fake.body).orders, []);
  } finally {
    // Windows kills only the parent, so end the whole tree (a development server would be left behind).
    if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore' });
    else child.kill();
    await new Promise((ok) => (child.exitCode === null && child.signalCode === null ? child.once('exit', ok) : ok()));
    rmSync(join(repo, 'uat', `site-${slot}`), { recursive: true, force: true });
    rmSync(join(repo, 'uat', `local-${slot}`), { recursive: true, force: true });
  }
});

test('uat.mjs refuses --phone with the Google Sheet backend: a build would use the live order script', () => {
  const run = spawnSync(process.execPath, ['scripts/uat/uat.mjs', '--phone', '--ci', '--backend', 'sheet'], {
    cwd: repo,
    env: { ...process.env, TK_UAT_LAN: '127.0.0.1' },
    encoding: 'utf8',
    timeout: 60_000,
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /--phone works with the local fake sheet only/);
});

// In this file and not in one of its own: test files run side by side, and two test runs that start in one folder at the
// same moment can take the same ports.
test('REL J-1: a test run by hand says "Test shop" at the top of the cart, because its UPI ID is the real one', { timeout: 600_000 }, async () => {
  const slot = await freeSlot(shuffled());
  const child = spawn(process.execPath, ['scripts/uat/uat.mjs', '--phone', '--offline'], {
    cwd: repo,
    env: { ...process.env, TK_UAT_SLOT: String(slot), TK_UAT_LAN: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let said = '';
  for (const out of [child.stdout, child.stderr]) out.on('data', (d) => (said += d));
  try {
    let html;
    while (!html) {
      assert.equal(child.exitCode, null, `the test run stopped: ${said.slice(-1500)}`);
      await new Promise((r) => setTimeout(r, 1000));
      html = await fetch(`http://127.0.0.1:${4321 + slot * 10}/cart/`).then((r) => (r.ok ? r.text() : undefined)).catch(() => undefined);
    }
    assert.match(html, /data-testid="test-shop"/);
    for (let i = 0; i < 50 && !said.includes('UAT.md'); i++) await new Promise((r) => setTimeout(r, 100)); // printed after the site answers
    assert.match(said, /release-launch.UAT\.md/, 'it names the checklist of this release');
  } finally {
    const gone = new Promise((r) => child.once('close', r));
    if (child.exitCode === null) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore' });
      else child.kill();
      await gone;
    }
    rmSync(join(repo, 'uat', `site-${slot}`), { recursive: true, force: true });
    rmSync(join(repo, 'uat', `local-${slot}`), { recursive: true, force: true });
  }
});
