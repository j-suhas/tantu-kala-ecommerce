/** Starts the page behind a payment link (from src/scripts/site.ts, only while PAYLINK_OPEN is true). */
import { render } from 'preact';
import PayLinkApp, { type PayShop } from './PayLinkApp';
import { readLink, type Read } from './view';

/** Reads the link and takes it out of the address (R-24). */
function take(): Read {
  const link = readLink(location);
  if (link !== 'none') history.replaceState(null, '', location.pathname);
  return link;
}

const root = document.getElementById('paylink')!;
const shop: PayShop = JSON.parse(root.dataset.shop!);
let n = 0;
/** Each time a new page: nothing of the one before is left, and an answer that is still on its way finds nobody. */
const show = (link: Read) => render(<PayLinkApp key={n++} link={link} shop={shop} />, root);
/** `first`: what stood in the address. site.ts has cleaned it already. A link tapped since then counts more. */
export function start(first: { hash: string; search: string }): void {
  root.dispatchEvent(new Event('ready')); // for NotLoaded.astro, which keeps the link when this file comes too late
  const { address } = root as HTMLElement & { address?: typeof first };
  const later = take();
  show(later === 'none' ? readLink(address ?? first) : later);
  // Another link tapped while this page is open changes only what stands behind the "#", and loads nothing.
  window.addEventListener('hashchange', () => {
    const link = take();
    if (link !== 'none') show(link);
  });
  // The browser can keep the page as it is and show it again with Back. Then nothing of the order may stand there.
  window.addEventListener('pagehide', () => show('none'));
}
