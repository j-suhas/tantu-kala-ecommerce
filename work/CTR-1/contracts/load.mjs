// Reads the contract examples and fills in the values that may not be written in a file: phone
// numbers, an email address and a body that is too long. Node built-ins only, so vitest and
// `node --test` can both use it. Both sides must read the examples through this file.
import { readFileSync, readdirSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`./${name}.json`, import.meta.url), 'utf8');

export const contract = JSON.parse(read('contract'));

/** Made at run time; the customer in every example. */
export const PHONE = '9' + '1'.padStart(9, '0');
export const OTHER_PHONE = '9' + '2'.padStart(9, '0');
export const EMAIL = ['sample', 'example.com'].join('@');

const VALUES = {
  '{{PHONE}}': PHONE,
  '{{OTHER_PHONE}}': OTHER_PHONE,
  '{{EMAIL}}': EMAIL,
  '{{LONG_BODY}}': 'x'.repeat(contract.maxBody.other + 1),
};

/** One example file, such as `order.create`, `envelope`, `legacy` or `pricing-feed`. */
export function load(name) {
  let text = read(name);
  for (const [mark, value] of Object.entries(VALUES)) text = text.replaceAll(mark, value);
  return JSON.parse(text);
}

/** Every example file name without `.json`. */
export const exampleFiles = () =>
  readdirSync(new URL('./', import.meta.url))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5));

/** The cleaning step of LLD-05 section 4a. */
export function clean(value, rule) {
  let v = value.replace(/\t/g, ' ').replace(/\r\n?/g, '\n');
  if (rule !== 'text') v = v.replace(/\n/g, ' ');
  return v.replace(new RegExp(contract.clean.remove, 'gu'), '').trim();
}
