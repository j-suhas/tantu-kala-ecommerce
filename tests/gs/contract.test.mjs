// apps-script/Contract.gs is a copy of tests/contracts/contract.json. One value that differs fails here.
import { expect, test } from 'vitest';
import { contract } from '../contracts/load.mjs';
import { createScript } from './harness.mjs';

const { ctx } = createScript();
const plain = (v) => JSON.parse(JSON.stringify(v));

test('limits, numbers, rules and fields are the same as in contract.json', () => {
  expect(plain(ctx.MAX_BODY_)).toEqual(contract.maxBody);
  expect(ctx.CLEAN_REMOVE_).toBe(contract.clean.remove);
  expect(ctx.CLEAN_VISIBLE_).toBe(contract.clean.visible);
  expect(plain(ctx.RULES_)).toEqual(contract.rules);
  expect(plain(ctx.ENVELOPE_)).toEqual(contract.envelope);
  expect(plain(ctx.LIMITS_)).toEqual(contract.limits);
  expect(plain(ctx.NUMBERS_)).toEqual(contract.numbers);
  const actions = Object.entries(contract.actions).map(([k, a]) => [k, { key: a.key, fields: a.fields }]);
  expect(plain(ctx.ACTIONS_)).toEqual(Object.fromEntries(actions));
  const settings = Object.entries(contract.actions['site.export'].reply).filter(([k]) => k.startsWith('settings.'));
  expect(plain(ctx.SETTINGS_FIELDS_)).toEqual(Object.fromEntries(settings.map(([k, v]) => [k.slice(9), v])));
});

test('the statuses in the dropdown of the Orders tab are the ones the contract allows', () => {
  expect(`^(?:${plain(ctx.STATUSES_).Orders.join('|')})$`).toBe(contract.rules.orderStatus);
});
