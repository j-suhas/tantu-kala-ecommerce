// ROB-1: faults on the way back from the order script. The script gets the message and acts on it; only its answer
// is spoilt. That is the case in which a second try can order, claim or ask twice.
const CORS = { 'access-control-allow-origin': '*' };

export const KINDS = {
  'no answer': () => {}, // never fulfilled: the page's own time limit has to end it
  'an answer cut off': async (route, res) => {
    const text = await res.text();
    await route.fulfill({ response: res, body: text.slice(0, Math.floor(text.length / 2)) });
  },
  'an error page (500)': (route) => route.fulfill({ status: 500, headers: CORS, contentType: 'text/html', body: '<!DOCTYPE html><title>Error</title>' }),
};

/** The first `times` messages of this action get the fault; the client makes two tries. Gives all that were sent. */
export async function spoil(page, fake, action, kind, times = 2) {
  const sent = [];
  await page.route(`${fake}/exec`, async (route) => {
    const body = JSON.parse(route.request().postData());
    if (body.action !== action) return route.fallback();
    sent.push(body);
    if (sent.length > times) return route.fallback();
    const res = await route.fetch(); // the script has it now
    await Promise.resolve(KINDS[kind](route, res)).catch(() => {}); // the page may have given up
  });
  return sent;
}

/** Lets time pass in the page until `done` is true. Gives the seconds it took. Needs page.clock.install(). */
export async function seconds(page, done, most = 60) {
  let s = 0;
  while (!(await done()) && s < most) {
    await page.clock.runFor(1000);
    s++;
  }
  return s;
}
