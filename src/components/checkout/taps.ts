/**
 * A press that began before the page stood still was meant for what stood there before. The one place for that rule. It
 * listens from the first script on (only a browser loads this file), so that a finger that went down before a screen came is known too.
 */
const TOO_SOON = 700;
const now = () => performance.now();
let at = -TOO_SOON;
/** When each finger (or the mouse) went down: another one, or a key, says nothing about it. */
const downs = new Map<number, number>();
/** The finger that went down or up last. A click follows the end of its own press, and older browsers do not name its finger. */
let last = 0;
/** After everybody has asked, and never a press that began since. */
const forget = (id: number, ms: number) => {
  const began = downs.get(id);
  setTimeout(() => void (downs.get(id) === began && downs.delete(id)), ms);
};
const listen = (type: string, heard: (e: PointerEvent) => void) => document.addEventListener(type, heard as EventListener, true);

listen('pointerdown', ({ pointerId }) => void downs.set((last = pointerId), now()));
listen('pointerup', ({ pointerId }) => forget((last = pointerId), 1000)); // it can leave the button first, and then no click comes
listen('pointercancel', ({ pointerId }) => forget(pointerId, 0));
listen('click', (e) => e.detail && forget(fingerOf(e), 0));

/** Which finger made this click. */
export const fingerOf = (e: Event): number => {
  const { pointerId } = e as PointerEvent;
  return downs.has(pointerId) ? pointerId : last;
};
/** Something else stands on the screen now, or in another place. */
export const moved = () => void (at = now());
/** For a press in a `click`: only with `detail`. Keys and screen readers have none, and what they press they have read. */
export const tooSoon = (e?: Event): boolean => (downs.get(e ? fingerOf(e) : last) ?? now()) < at + TOO_SOON;
