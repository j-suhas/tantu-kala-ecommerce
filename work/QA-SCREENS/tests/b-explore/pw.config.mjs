// Exploration for part B: the committed settings, but on servers that already run (slot 28). TK_DIR picks the folder with the specs.
import base from '../../../../playwright.config.mjs';
export default { ...base, webServer: undefined, testDir: process.env.TK_DIR ? `../../../../${process.env.TK_DIR}` : '.', outputDir: `../../../../test-results/${process.env.TK_OUT ?? 'b'}`,
  reporter: [['list']], use: { ...base.use, trace: 'off', screenshot: 'off' }, workers: 1 };
