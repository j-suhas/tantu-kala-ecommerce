/** Starts the form on /order-status/. */
import '../checkout/fresh';
import { render } from 'preact';
import { drawInto } from '../checkout/parts';
import StatusApp, { EMPTY } from './StatusApp';
import { lastRef } from './view';

const root = document.getElementById('status')!;
// What she typed while the page was loading. Else the last order of this phone, and never the phone number.
// After Back or a reload the browser may have filled in what stood there before: on a shared phone that is somebody else's.
const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
const typed = (id: string) => (visit?.type === 'navigate' ? (document.getElementById(id) as HTMLInputElement).value : '');
let app: StatusApp | null = null;
drawInto(root, () => render(<StatusApp ref={(it) => void (app = it)} ready typed={{ ref: typed('os-ref') || lastRef(Date.now()), phone: typed('os-phone') }} />, root));
// The browser can keep the page as it is and show it again with Back. Then nothing of the order may stand there (R-24).
window.addEventListener('pagehide', () => app?.form(EMPTY));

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
