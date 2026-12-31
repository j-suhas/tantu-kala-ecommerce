/**
 * One message to the order script and its raw answer (LLD-05 §2). Used by api.ts and api-events.ts;
 * pages import api.ts. The file says ".ts" in its imports so that `node --test` can load it too.
 */
import type { ApiAction } from './types.ts';

export interface SendOptions {
  /** What the hidden form field holds. Send it as it is: the server decides (LLD-05 §2). */
  hp?: string;
  /** Tests only. Pages leave these two out and get the values of the build. */
  url?: string;
  buildId?: string;
}

/** Never the v1 address (`SITE.orderWebhookUrl`): that script does not know these messages (R-59). */
export const apiUrl = (): string => import.meta.env?.PUBLIC_API_URL || '';
export const buildId = (): string => import.meta.env?.PUBLIC_BUILD_ID || 'dev';

export function envelope(action: ApiAction, payload: unknown, opts: SendOptions, key?: string): string {
  // JSON leaves out a key that is undefined.
  return JSON.stringify({ v: 1, action, key, buildId: opts.buildId ?? buildId(), hp: opts.hp ?? '', payload });
}

/** The text of the answer, or why there is none. An error text is dropped here: it can hold what was sent. */
export async function post(url: string, body: string, ms: number): Promise<{ text: string } | 'OFFLINE' | 'TIMEOUT'> {
  let late = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const stop = new AbortController();
    timer = setTimeout(() => {
      late = true;
      stop.abort();
    }, ms);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      redirect: 'follow',
      credentials: 'omit',
      cache: 'no-store',
      signal: stop.signal,
    });
    // The time also covers reading: a reply can stop half way. The HTTP status says nothing (LLD-05 §1).
    return { text: await res.text() };
  } catch {
    return late ? 'TIMEOUT' : 'OFFLINE';
  } finally {
    clearTimeout(timer);
  }
}
