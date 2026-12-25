/** Puts a form on its page. Each type starts itself with it: custom.tsx and bulk-form.tsx (from src/scripts/site.ts, only while
 * REQUESTS_OPEN is true). */
import { render } from 'preact';
import RequestApp from './RequestApp';
import type { Kind } from './rules';
import { newRequest } from './sending';

const root = document.getElementById('request')!;

export function start(kind: Kind) {
  let soon = false;
  const app = newRequest(kind, () => {
    if (soon) return;
    soon = true;
    queueMicrotask(show); // never inside an event: taking away the field with the focus is an event too
  });
  function show() {
    soon = false;
    render(<RequestApp kind={kind} app={app} />, root);
    app.drawn();
  }
  root.replaceChildren(); // the "getting ready" part of the page
  show();
  return show;
}

// A double tap is one tap, on the whole page. The second one would land on what the first one brought under the finger:
// the next "Remove", WhatsApp on the last screen, or a link of the footer when the page gets short. A click from the
// keyboard has no `detail` and always counts. "One more" (.rq-step) counts every time, as long as it is the same button.
let last: any = { timeStamp: -1e9, clientX: 0, clientY: 0 };
document.addEventListener('click', (e) => {
  const on = (e.target as Element).closest('a, button');
  if (!e.detail || !on) return;
  if (!(on.matches('.rq-step') && on.contains(last.target)) && e.timeStamp - last.timeStamp < 500 && Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) < 24) {
    e.preventDefault();
    e.stopPropagation();
  } else last = e;
}, true);
