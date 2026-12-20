Ruling: check:csp lives at scripts/check-csp.mjs, not scripts/ci/check-csp.mjs — the guard-files hook blocked scripts/ci/ for tk-data ("outside tk-data's write scope") — cost if wrong: lead moves one file and one package.json path.
Ruling: e2e/ver1-breaker-csp.spec.mjs not edited (hook blocked it); handoff lists the 3 edits it needs — cost if wrong: spec stays red until the lead applies them.
