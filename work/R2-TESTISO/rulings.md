# Rulings: R2-TESTISO

1. Lead: "one command, 0 failed, twice" is not met, and the merge does not wait for it. Why: the cause is reproduced and fixed, the order of projects that failed passes in one command (18 of 18, `verify.md`), and every later task needs this fix. The lead starts the one-command full run right after the merge and writes the result in STATE.md. CI-E2E then has to show a clean full run in CI. Cost if wrong: a flaky test run, not a customer problem.
2. Lead: a data folder per test slot is accepted, although the brief did not ask for it. Why: parallel test agents were overwriting each other's saved orders.
3. Lead: reviewer findings 3 and 4 (drop a stale request before it fetches prices; print a line when one is dropped) go to CI-E2E, which works in the same file.
