// The builder's helpers, pointed at this tester's fake (9047).
import { FAKE } from './pw.config.mjs';
export { FIX, WHO, TOKEN, NO, saved, closeNetwork, useFixture, putBag, openBag, fill, storage, openPieces, festival, rupees } from '../../e2e-proposed/bag-shop.mjs';
export const sheet = async (request) => (await request.get(`${FAKE}/api/state`)).json();
export const reset = (request) => request.post(`${FAKE}/__reset`);
export { FAKE };
export const id = (page, name) => page.getByTestId(name);
/** Is the element inside the part of the screen that can be seen now? */
export const inView = (locator) =>
  locator.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { top: Math.round(b.top), bottom: Math.round(b.bottom), vh: innerHeight, seen: b.top < innerHeight && b.bottom > 0 };
  });
