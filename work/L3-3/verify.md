# L3-3 part A: verify

Run by the lead on 25 Dec on 9e34d22 (fix round 2, `lib.patch` applied, release/launch merged in).

| Check | Result |
| --- | --- |
| Build | ok |
| check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 4685 passed, 1 todo |
| test:uat | 88 passed, 0 failed, 12 todo (known) |

Browser suites, run by the builder on 5c32344 with the patch: android-small and desktop pass all of L3-3 (130 each), the attack tests (40 each) and L3-1 (112 and 111). On iphone L3-3 128 of 130 and the attack tests 37 of 40; those five passed when repeated. L3-1 had seven failures there.

**Those iphone tests again, by the lead, one at a time while other agents used the computer:** 12 run, 8 passed (all eight two-tab cases), 4 failed: `l3-1-journey:84`, `l3-1-press:54`, `:70`, `:106`. I read the page and the message of each:

- 54 and 70: the order went out with the total that the button showed (₹489 and ₹800). The test's second tap came after the 0.7 seconds in which the page ignores a press.
- 84 and 106: the screen "Placing your order" had been there and was gone when the test looked, because the answer had come.

So the page did the right thing, and the tests depend on the speed of the computer. **Part B must repair these four before they go into CI**: the answer waits until the test lets it go, and the time between two taps is measured inside the page.

**Attack test and device test:** round 1, findings repaired; tests in `tests/`.

**Not checked:** a real phone, a real UPI app, a screen reader, the browsers inside WhatsApp and Instagram. They stand in the owner's list in `handoff-a.md`.

Result: PASS
