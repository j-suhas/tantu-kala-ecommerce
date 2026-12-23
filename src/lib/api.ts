import { envelope, apiUrl, post, type SendOptions } from './api-send.ts';
import type { ApiActions, ApiResult, ClientErrorCode, KeyedAction } from './types.ts';

type BrowserAction = Exclude<keyof ApiActions, 'site.export' | 'event.log'>;
type Payload<A extends BrowserAction> = ApiActions[A]['payload'];

const none = (code: ClientErrorCode): { ok: false; error: { code: ClientErrorCode; retryable: boolean } } => ({
  ok: false,
  error: { code, retryable: code !== 'HONEYPOT' },
});

export function newKey(): string | null {
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
  } catch {
    return null;
  }
}

async function call<A extends BrowserAction>(action: A, payload: Payload<A>, opts: SendOptions = {}, key?: string | null): Promise<ApiResult<A>> {
  const url = opts.url ?? apiUrl();
  if (!url || key === null) return none('OFFLINE');
  let body: string;
  try {
    body = envelope(action, payload, opts, key);
  } catch {
    return none('OFFLINE');
  }
  const got = await post(url, body, 15_000);
  if (typeof got === 'string') return none(got);
  try {
    const r = JSON.parse(got.text);
    if (r.ok === true && typeof r.data === 'object')
      return Object.keys(r.data).length ? r : none('HONEYPOT');
    if (r.ok === false && r.error) return r;
  } catch {
    /* not JSON */
  }
  return none('BAD_REPLY');
}

type Key<A> = A extends KeyedAction ? string | null : never;
export const createOrder = (payload: Payload<'order.create'>, key: Key<'order.create'>, opts?: SendOptions) =>
  call('order.create', payload, opts, key);
export const campaignRemaining = (payload: Payload<'campaign.remaining'>, opts?: SendOptions) =>
  call('campaign.remaining', payload, opts);
