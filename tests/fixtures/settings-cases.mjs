// Turns settings-cases.json into full settings, one per case. Node built-ins only, so vitest and
// `node --test` (the Google side, PB-2) can both use it.
import { readFileSync } from 'node:fs';

const { base, cases } = JSON.parse(readFileSync(new URL('./settings-cases.json', import.meta.url), 'utf8'));

/** 'offers.auto.0.label' as its parts. A name in double quotes stays whole; '' is the settings themselves. */
const parts = (path) => (path.startsWith('"') ? [path.slice(1, -1)] : path.split('.'));

function build({ set = {}, remove = [] }) {
  if ('' in set) return structuredClone(set['']);
  const settings = structuredClone(base);
  const spot = (path) => {
    const names = parts(path);
    const last = names.pop();
    return [names.reduce((at, name) => at[name], settings), last];
  };
  for (const [path, value] of Object.entries(set)) {
    const [group, name] = spot(path);
    group[name] = structuredClone(value);
  }
  for (const path of remove) {
    const [group, name] = spot(path);
    delete group[name];
  }
  return settings;
}

/** [{ id, ok, settings, at?, says? }] */
export const settingsCases = cases.map(({ id, ok, at, says, ...change }) => ({ id, ok, at, says, settings: build(change) }));
