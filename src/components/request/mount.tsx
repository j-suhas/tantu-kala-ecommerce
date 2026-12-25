/** Puts a form on its page. Each type starts itself with it: custom.tsx (from src/scripts/site.ts, only while REQUESTS_OPEN is true). */
import { render } from 'preact';
import RequestApp from './RequestApp';
import type { Kind } from './rules';

const root = document.getElementById('request')!;

export function start(kind: Kind) {
  root.replaceChildren(); // the "getting ready" part of the page
  render(<RequestApp kind={kind} />, root);
}

// A double tap is one tap. The second one would land on what the first one brought under the finger: the next "Remove",
// or WhatsApp on the last screen. A click from the keyboard has no `detail` and always counts.
let last = { timeStamp: -1e9, clientX: 0, clientY: 0 };
root.addEventListener('click', (e) => {
  if (!e.detail || !(e.target as Element).closest('a, button')) return;
  if (e.timeStamp - last.timeStamp < 500 && Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) < 24) {
    e.preventDefault();
    e.stopPropagation();
  } else last = e;
}, true);
