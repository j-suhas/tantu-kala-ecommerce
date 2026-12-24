// Shared by the breaker's probes for L3-2. Runs the real .gs files through tests/gs/harness.mjs.
import { PHONE } from '../../../tests/contracts/load.mjs';
import { example, HOUR, NOON, readyScript, SETUP } from '../../../tests/gs/harness.mjs';
export * from '../../../tests/gs/harness.mjs';
export { PHONE };

export const shop = (props) => readyScript({ props: { ...SETUP, OWNER_EMAIL: 'owner (fake)', ...props } });
const FULL = example('order.create', 'full order').request;
export const order = (i = 0, change) => {
  const m = structuredClone(FULL);
  m.key = `FAKE-brk-key--${String(i).padStart(8, '0')}`;
  m.payload.customer.phone = String(Number(PHONE) + i);
  change?.(m.payload, m);
  return m;
};
export const ask = (ref, claimToken) => ({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken } });
export const claim = (s, ref) => s.post(ask(ref, s.ctx.token_('claim', ref, '')));
export const at = (ms) => new Date(NOON + ms);
export const seed = (s, ref, over) =>
  s.seed('Orders', { ref, key: `key-${ref}`, createdAt: at(-HOUR), channel: 'website', name: 'Sample Customer', total: 519, status: 'Placed', statusAt: at(-HOUR), ...over });
export const rowsOf = (s) => s.sheet('Orders').rows;
export const lastLog = (s) => s.rows('Log').at(-1);
export const rng = (seedText) => {
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
