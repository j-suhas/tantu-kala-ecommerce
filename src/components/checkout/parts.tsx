/** Small pieces that the checkout screens share. */
import type { ComponentChildren } from 'preact';

export const Err = ({ id, children }: { id?: string; children: ComponentChildren }) => (
  <p class="co-err" id={id}>
    <span class="co-ic" aria-hidden="true">!</span>
    <span>{children}</span>
  </p>
);

export const Good = ({ children }: { children: ComponentChildren }) => (
  <p class="co-good" role="status">
    <span aria-hidden="true">✓</span>
    <span>{children}</span>
  </p>
);

export const PROBLEM = 'co-problem';

/**
 * Puts the focus on something that has just been drawn, and that onto the screen. At once: the site scrolls smoothly, and on
 * iPhone the next drawing of the page stops that halfway. Then a new screen stood at its end, without number and amount.
 */
export function show(id: string): void {
  const at = document.getElementById(id);
  if (!at) return;
  at.focus({ preventScroll: true });
  // `nearest` moves nothing that is on the screen already.
  if (at.tagName !== 'H1') return at.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  const { top, bottom } = at.getBoundingClientRect();
  if (top < 0 || bottom > innerHeight) scrollTo({ top: 0, behavior: 'instant' });
}

/** The first drawing of a page. NotLoaded.astro goes only after it: when it breaks, that message takes the place of the page. */
export function drawInto(root: HTMLElement, draw: () => void): void {
  try {
    draw();
  } catch (e) {
    root.hidden = true;
    throw e;
  }
  root.nextElementSibling!.remove();
  root.classList.remove('co-waits');
}

/** `problem` interrupts: it is read out, and the page puts the focus on it. */
export function Notice(props: { title: string; problem?: boolean; children?: ComponentChildren }) {
  const { title, problem, children } = props;
  return (
    <div
      class={problem ? 'co-notice co-notice-problem' : 'co-notice'}
      role={problem ? 'alert' : 'note'}
      id={problem ? PROBLEM : undefined}
      tabIndex={problem ? -1 : undefined}
    >
      <span class="co-ic" aria-hidden="true">{problem ? '!' : 'i'}</span>
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </div>
  );
}

export const LoadAgain = ({ look = 'co-link co-row' }: { look?: string }) => <a class={look} href="/cart/">Load the page again</a>;

/** Who gets the money, with the owner's open question beside it as long as there is one. */
export const Payee = ({ payee, payeeMarker }: { payee: string; payeeMarker: string }) => (
  <p><strong>{payee}</strong> {payeeMarker && <span class="co-owner">{payeeMarker}</span>}</p>
);

export function WhatsApp(props: { href: string; second?: boolean; testid: string; onOpen?: () => void; children: ComponentChildren }) {
  return (
    <a
      class={props.second ? 'co-btn co-btn-second' : 'co-btn'}
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={props.testid}
      onClick={props.onOpen}
    >
      {props.children}
    </a>
  );
}
