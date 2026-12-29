// HOME-HERO: the tool that makes the web copies of a home page scene. It runs in a temp folder with made-up pictures.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

vi.setConfig({ testTimeout: 60000 });

const root = mkdtempSync(join(tmpdir(), 'scene-'));
const out = join(root, 'public/images/home');
afterAll(() => rmSync(root, { recursive: true, force: true }));
beforeAll(async () => {
  for (const [name, width, height] of [['small', 900, 600], ['big', 3200, 1800]] as const) {
    await sharp({ create: { width, height, channels: 3, background: '#caa' } }).png().toFile(join(root, `${name}.png`));
  }
  mkdirSync(out, { recursive: true });
});

const run = (...args: string[]) => spawnSync(process.execPath, [resolve('scripts/optimize-scene.mjs'), ...args], { cwd: root, encoding: 'utf8', timeout: 60000 });
const copies = (name: string) => readdirSync(out).filter((f) => f.startsWith(name)).sort();

describe('npm run scene', () => {
  test('never wider than the picture; replaces only older copies of the same name', () => {
    for (const file of ['lamps-1920.webp', 'lamps-phone-480.jpg']) writeFileSync(join(out, file), 'old');
    const r = run('small.png', 'lamps');
    expect(r.stderr).toBe('');
    expect(copies('lamps')).toEqual(['lamps-480.jpg', 'lamps-480.webp', 'lamps-768.jpg', 'lamps-768.webp', 'lamps-900.jpg', 'lamps-900.webp', 'lamps-phone-480.jpg']);
  });

  test('stops at 2560 pixels', () => {
    expect(run('big.png', 'wide').status).toBe(0);
    expect(copies('wide').filter((f) => f.endsWith('.webp'))).toEqual(['wide-1200.webp', 'wide-1920.webp', 'wide-2560.webp', 'wide-480.webp', 'wide-768.webp']);
  });

  test('cuts out the part asked for', async () => {
    run('small.png', 'cut', '0.5', '1', '0', '0.5');
    const { width, height } = await sharp(join(out, 'cut-450.jpg')).metadata();
    expect([width, height]).toEqual([450, 300]);
  });

  test.each([
    [['small.png'], 'Write the picture and a name'],
    [['small.png', 'My Lamps'], 'may only have small letters'],
    [['nothing.png', 'lamps'], 'Cannot open "nothing.png"'],
    [['small.png', 'lamps', '0.9', '0.1', '0', '1'], 'four numbers between 0 and 1'],
  ])('%j stops with a plain message', (args, words) => {
    const before = copies('');
    const r = run(...args);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(words);
    expect(copies('')).toEqual(before);
  });
});
