# REL, repair: a tap that began in time is forgotten

Found by the browser tests of #125 at 53f1e47. In `src/components/checkout/taps.ts` a timer after each click sets `down` to 0, also when a new press began since. Then a press that began before the pay screen can count as "I've paid".

1. `e2e/l3-3-tabs.spec.mjs`: the click and the new press in one step, so the test shows the fault every time. See it fail.
2. `taps.ts`: the timer clears only the press that ended. See it pass, with all of `l3-3-tabs`, `l3-3-pay` and `l3-1-press`.

Approved: lead, 26 Dec 2026
