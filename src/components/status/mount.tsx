/** Starts the form on /order-status/. */
import { render } from 'preact';
import StatusApp from './StatusApp';
import { lastRef } from './view';

const root = document.getElementById('status')!;
// What she typed while the page was loading. Else the last order of this phone, and never the phone number.
const typed = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
render(<StatusApp ready typed={{ ref: typed('os-ref') || lastRef(Date.now()), phone: typed('os-phone') }} />, root);

// A double tap is one tap. The second one would land on what the first one brought under the finger.
// A click from the keyboard has no `detail` and always counts.
let last = { timeStamp: -1e9, clientX: 0, clientY: 0 };
root.addEventListener('click', (e) => {
  if (!e.detail || !(e.target as Element).closest('a, button')) return;
  if (e.timeStamp - last.timeStamp < 500 && Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) < 24) {
    e.preventDefault();
    e.stopPropagation();
  } else last = e;
}, true);
