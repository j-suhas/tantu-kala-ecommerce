# Verify: R2-TESTISO (23 Dec 2026)

Run by the lead on this branch with `release/launch` merged in.

| Check | Result |
| --- | --- |
| Fake backend tests, new code | 56 pass, 0 fail, 10 todo |
| Same tests, old `fake-apps-script.mjs` | 48 pass, 8 fail |
| `npx vitest run` | 388 passed |
| `npm run build` | exit 0 |
| android-small, then desktop, one command, one worker: `cart-r-device`, `ver1-journey-wild2`, `core-order` | 18 passed, 0 failed |

Reported by the builder, not rerun: two full runs split into android-small and desktop. Run 1 had 0 unexpected failures. Run 2 had 16, all "failed to fetch module" on one development server; their two files passed when rerun alone (32 of 32).

Not shown: a clean full run in one command. See `rulings.md` 1.
No brutal-test team: only the local test backend changes, nothing a customer or Suhas's Sheet uses.

Result: PASS
