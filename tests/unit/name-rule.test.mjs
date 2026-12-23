// The form and the order script must accept the same names (FIX-1): a drift here means a customer
// passes the form and the order is silently refused (the site cannot read the reply in v1).
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const rule = (file) => readFileSync(file, 'utf8').match(/NAME_RE\s*=\s*(\/.*\/u);/)?.[1];

test('checkout.ts and Code.gs use the same name rule', () => {
  expect(rule('src/scripts/checkout.ts')).toBeDefined();
  expect(rule('apps-script/Code.gs')).toBe(rule('src/scripts/checkout.ts'));
});
