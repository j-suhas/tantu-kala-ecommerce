# Task brief: L6-1, off-site orders and payment links

- Requirements: OPS-1, OPS-2, OPS-6; LLD-06 §3 (`order.payInfo`) and §6; D-66 B-3   Release: launch   Risk: high (money, customer data)

| Part | Branch | Who | What |
| --- | --- | --- | --- |
| A | `task/L6-1-a-script` | tk-apps-script, Opus | The menu items "Log off-site order" and "Make payment link", and `order.payInfo` |
| B | `task/L6-1-b-page` | tk-frontend, Opus | `/pay/` from the mockup `pay-link.html`. After L3-3 part A, whose payment parts it reuses |

## Part A, what to build

1. Own files `apps-script/PayLink.gs` and `apps-script/Offsite.gs`. Base on OPS-MENU part A (`Owner.gs`, `Paid.gs`): merge `task/OPS-MENU-a-daily` into yours for the work if it is not on `release/launch` yet.
2. **Make payment link**, for the selected order: LLD-06 §6. A random token for each order (B-3), the link with reference and token behind `#`, and a ready message to copy. The site address comes from one setting, never from the Sheet's content. The test project never gives a link to the live site.
3. **`order.payInfo`** by the contract. An amount only for a `Placed` order inside its date. `ALREADY_PAID` and `CLOSED` only with the right token; else `NOT_FOUND`, in the same way for a wrong token and an unknown reference.
4. **Log off-site order**: the same checks, prices and save as `order.create`, not a second copy of them; channel WhatsApp, Instagram or in person. The window shows the total before it saves. Plain Google dialogs if they do, else a sidebar with no address from outside. A press twice, a window left open or a fault gives one order.
5. README for the owner.

## Threats, each with a test

R-05, R-08, R-09, R-23, R-24, R-32, R-33.

## Acceptance

- [ ] The same bag gives the same total from the site and from this window, by the shared price cases.
- [ ] One case for each status, and a quote one day past its date: amount only where it may be paid.
- [ ] No token in Log, email or error text. Making a link again gives the same link, unless the owner asks for a new one.
- [ ] Steps for the test Sheet in the handoff.

## Not to touch

`Menu.gs`, `Contract.gs`, `tests/gs/harness.mjs`, `tests/contracts/`, `src/`. If saving an order needs a small change in the order files so that it can be shared, name it in the handoff. Other lines for shared files go as a patch in the handoff. No new npm package.
