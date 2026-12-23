import { checkReply, noReply, type BrowserAction } from './api-guards.ts';
import { envelope, apiUrl, post, type SendOptions } from './api-send.ts';
import type { ApiActions, ApiResult, KeyedAction } from './types.ts';

type Payload<A extends BrowserAction> = ApiActions[A]['payload'];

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
  if (!url || key === null) return noReply('OFFLINE');
  let body: string;
  try {
    body = envelope(action, payload, opts, key);
  } catch {
    return noReply('OFFLINE');
  }
  const got = await post(url, body, 15_000);
  if (typeof got === 'string') return noReply(got);
  return checkReply(action, got.text);
}

type Key<A> = A extends KeyedAction ? string | null : never;
export const createOrder = (payload: Payload<'order.create'>, key: Key<'order.create'>, opts?: SendOptions) =>
  call('order.create', payload, opts, key);
export const campaignRemaining = (payload: Payload<'campaign.remaining'>, opts?: SendOptions) =>
  call('campaign.remaining', payload, opts);
