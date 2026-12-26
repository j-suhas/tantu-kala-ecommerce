/**
 * A press that began before the page stood still was meant for what stood there before. The one place for that rule. It
 * listens from the first script on (only a browser loads this file), so that a finger that went down before a screen came is known too.
 */
const TOO_SOON = 700;
const now = () => performance.now();
let at = -TOO_SOON;
let down = 0;

document.addEventListener('pointerdown', () => void (down = now()), true);
for (const end of ['click', 'pointercancel'])
  document.addEventListener(end, () => {
    const ended = down;
    setTimeout(() => void (down === ended && (down = 0))); // after everybody has asked, and never a press that began since
  }, true);

/** Something else stands on the screen now, or in another place. */
export const moved = () => void (at = now());
/** For a press in a `click`: only with `detail`. Keys and screen readers have none, and what they press they have read. */
export const tooSoon = (): boolean => (down || now()) < at + TOO_SOON;
