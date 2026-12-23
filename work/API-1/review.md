# Review: API-1

| Review | Result |
| --- | --- |
| tk-security (Opus), b596f9b | approve, 3 Low: `savedNothing` too generous, the reply's total not compared, a loose type. All fixed |
| tk-reviewer, b596f9b | changes requested: limits not tested on both sides, a misleading comment about payment, small comment fixes. All fixed. One shared form-check helper goes to L3-1 |
| Both again, 5809d98 | approve. The one gap left (fixed word lists) is closed by the lead in the next commit |

Corrected with it: LLD-04 §4a (only four codes prove that nothing was saved), LLD-05 §4a, §5 and §6.

Carried to other tasks:

- L3-1: one `newKey()` per checkout, stored before sending; Retry sends the stored payload again; `choices` never holds a phone or address; the built file holds `PUBLIC_API_URL`
- L3-3: payment only for status `Placed` inside 72 hours
- L4-1: compare the number of tokens with the number of photos; its own WhatsApp text when only a photo failed
- L5-1: `rel="noopener noreferrer"` on the tracking link
- F-6: the server looks up the key before prices and daily totals, with the test "saved order, daily total reached, same message again gives ok"

Verdict: approve
