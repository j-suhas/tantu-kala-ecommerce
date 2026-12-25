// The form and the order scripts must accept the same names (FIX-1): a drift here means a customer passes the form
// and the order is refused. The new script has the same check in form-checks.test.ts.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { checkField } from '../../src/lib/form-checks';
import { EMAIL } from '../contracts/load.mjs';

const [, source] = readFileSync('apps-script/Code.gs', 'utf8').match(/NAME_RE\s*=\s*\/(.*)\/u;/);
const v1 = new RegExp(source, 'u');

test.each([
  'Asha Rao', "D'Souza", 'D\u2019Souza', 'A. K. Sharma', 'Anne-Marie', 'सीता', 'क्\u200Dष', 'Al', 'A'.repeat(50),
  'A', '', '2 Asha', 'Asha 2', 'Asha, Rao', EMAIL, '<b>Asha', '-Asha', '.', 'A'.repeat(51), '\u200Cक',
])('the form and Code.gs agree on %j', (name) => {
  expect(checkField('name', name).ok).toBe(v1.test(name));
});
