// Screenshot helper: node work/DZ-2a/shot.mjs <outDir> <sectionId> <name>
import { chromium } from '@playwright/test';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const [, , outDir, id, name] = process.argv;
const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/mockups/patterns.html');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 360, height: 800 } });
await p.goto(pathToFileURL(file).href);
await p.locator('#' + id).locator('xpath=ancestor::section').screenshot({ path: path.join(outDir, name + '.png') });
await b.close();
