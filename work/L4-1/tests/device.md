# device and look — L4-1 part A (25 Dec 2026) · model Sonnet 5.6 · seed L4-1

Rounds: devices, perf, a11y; wildcard visual (first-time buyer, Samsung Internet UA 360 x 780, offline after submit) and
edge (careful reader, Android 412 x 915). Core order round not run: the brief gave this page only, and the lead runs the
full suite. Commit under test 9527551, build with the switch open, slot 43, pretend order server, Chromium (one WebKit probe).

Covered: the form, sending, one photo failed, sent, refused, offline; 320, 360, 390, 412, 1280 px; 640 x 360; 320 x 256
(400% zoom of 1280 x 1024); text 115, 130, 200% (root font size); forced colours, dark, reduced motion; first visit on
Fast and Slow 3G with the processor 4 times slower; keyboard only; accessibility tree; the new lines on /privacy/.

Not covered: real phones; a real phone keyboard (keyboard cover is computed, lower 45% of the screen); TalkBack and
VoiceOver (tree and DOM only); iOS date field; a real HEIC; real Samsung Internet; in-app browsers; contrast (not
measured again); axe (not installed); Lighthouse; upload speed (the pretend server answers inside the browser, so
throttling does not reach it); the real script; photo safety, lost answers, double taps, storage (the attack tester's).

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Major | The sticky header hides the line that says what happened | 360 px, text 130%, send | Focused content not fully hidden (WCAG 2.4.11); brief: all states with text twice as large | Header wraps to 113 px (64 assumed). "Request sent" is 49 px under it, so all of it. "Your request is saved" and other notice titles 18 px under; at 200% 34 to 64 px | `device-header.mjs`. `RequestApp.tsx:129` | D1 |
| 2 | Minor | The end screen does not say this is not yet an order, or what happens next | Send | Brief A7, mockup "How it works" | "Nothing to pay now. We reply on WhatsApp." The intro is hidden here. Same words as mockup state 8 | `RequestApp.tsx:423` | D4 |
| 3 | Minor | Needed fields are not told as needed | Screen reader on the name, phone, description | a11y charter | No `required`, no `aria-required`; only the lack of "(optional)" | `device-probe.mjs reader`. `RequestApp.tsx:445` | D2 |
| 4 | Minor | Photo progress region is not there until it has words | Choose a photo with a screen reader | Brief A: spoken status for each photo | `.rq-state:empty{display:none}`; readers often skip a region that appears with its text (not heard) | `request.css` `.rq-state:empty` | D3 |
| 5 | Minor | From the error list, the message lands where the keyboard is | 360 x 800, "Send request" with errors, tap "Name" | Message at the field stays visible | Message ends at y 784; a keyboard starts near 440. The list names the field, not the problem | `device-probe.mjs keyboard`. `RequestApp.tsx:484` | no |
| 6 | Minor | The error list is an alert that changes while typing | After errors, type one letter | Spoken once | Text becomes "Check 2 details"; an alert is read again (not heard) | `device-probe.mjs reader`. `RequestApp.tsx:80`, `:474` | no |
| 7 | Minor | A privacy sentence reads as if a copy is kept | /privacy/ with the form open | Plain, true words | "Each photo is saved again on your phone before it is sent." The same page says photos are never kept | `src/pages/privacy.astro` "Where it goes" | no |
| 8 | Nit | The next field moves 49 px when the field left behind gets its error | Phone "123", tap Email | Nothing jumps under a finger | Moved 49 px; the tap still landed | `device-probe.mjs blur` | no |
| 9 | Nit | Enter on the last field goes to "Read the Terms" | Email, keyboard "next" | "done", keyboard closes | Focus on a link | `RequestApp.tsx:522`, `:460` | D5 |
| 10 | Nit | Name keyboard does not capitalise each word | Name field | `autocapitalize="words"` | Not set | `RequestApp.tsx:520` | no |
| 11 | Nit | "How many" refuses a Devanagari digit | Type "२" | Read as 2, or say "use 0 to 9" | "Write a whole number, such as 2" | `request.ts` `check` | no |
| 12 | Nit | Forced colours: the moving bar has no fill, the spinner is a full ring | Windows contrast theme | A visible sign of work | The word "Sending" still says it | `request.css` `.rq-bar i`, `.rq-spin` | no |
| 13 | Nit | "Change what you wrote" lands mid-intro, focus on a hidden heading | Refused screen, tap it | Focus visible | h1 half under header; no ring | `RequestApp.tsx:376` | no |
| 14 | Nit | No word that photos go with a retry | No answer, 2 photos | She knows they are kept | "What you typed is still here" only | `RequestApp.tsx:367` | no |

Result: 0 Blocker, 1 Major, 6 Minor, 7 Nit

## Mockup (`custom-order.html`)

| State | Verdict |
| --- | --- |
| 1 ready | same |
| 2 loading, no script | better: a WhatsApp link if it never loads |
| 3 photos chosen | better: real small pictures, "Getting photo 1 ready" |
| 4 photo problems | same ("Add more photos" still offered at 5 of 5, as drawn) |
| 5 form errors | same; phone message longer and clearer |
| 6 sending | same |
| 7 one failed | better: true wording, request number |
| 8 sent | same words; worse at large text (finding 1) |
| 9 no answer | better: true title, her words shown |
| 10 too many | same, plus change and clear |
| 11 already received | added, not drawn |

## Held

- No sideways scroll at any width or text size tried; summary and fields clear of the header at 100%, in landscape and at 400% zoom.
- Keyboard: order follows the page; focus goes to the next "Remove", then to "Add photos"; to the status while sending, the notice on failure, the heading on success.
- Keyboards: numeric for "How many", phone pad with `tel-national`, email pad, `name` autofill. "+91 90000 00001" is sent as ten digits.
- Typed text does not move while the error list shrinks (Chromium and WebKit).
- Reduced motion: no running animation. Dark setting: page stays light and readable.
- Offline after send: true title; Retry gives one request with both photos. Devanagari and emoji are sent unchanged.
- First visit: about 198 KB as served locally (form script 33 KB as sent by the local server), layout shift 0.019.
  Form ready in 3.9 s on Fast 3G and 10.1 s on Slow 3G, processor 4 times slower; heading in 1.2 s and 2.6 s.
- prose-lint on the three changed pages' sources: 0 errors, 0 warnings.

## How to run

`TK_UAT_SLOT=43 npx playwright test -c work/L4-1/tests/device.config.mjs` (all five fail now on purpose). The probe
scripts need `node work/L4-1/e2e-proposed/serve.mjs` running on the same slot.
