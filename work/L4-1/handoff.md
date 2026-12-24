# Handoff: L4-1 part A, custom order request page

- Branch: `task/L4-1-a-page`, not pushed. Status: done against a pretend server. The switch is closed.

## Done

- `/custom-order/`: form, up to 5 photos, sending, all ten states of the mockup. Built only while `REQUESTS_OPEN` is true; while it is false every "Custom orders" link leads to `/contact/#custom` as before.
- Photos are drawn new on the phone: upright, longest side 1,600 px, JPEG, at most 409,600 bytes, no EXIF, no file name.
- Words first, photos one by one, each with its own token. A retry, reload, double tap or copied tab gives one request.

## Part B must

1. Look up the key before it checks the daily limit. The page takes "too many" as "nothing was saved".
2. Same key and same message: the same request number and the same upload tokens again.
3. Same key and another message: `INVALID_FIELD` with `field: "key"`, never the first request's number.
4. Give exactly `photoCount` tokens, in the order of `index`. Each one works for one photo of one request.
5. Take the same photo again with `ok` and without a second file, because an answer can get lost.
6. Answer `NOT_FOUND`, not retryable, for a wrong token or after one hour.
7. Check by itself that a photo is a JPEG without EXIF and at most 409,600 bytes. The page's work can be bypassed.
8. Answer a filled hidden field with an error, not with a made-up success. The page then offers WhatsApp.

## Patches for the lead (outside my write scope)

1. New file `src/config/requests.mjs`:
   ```js
   /** true only when the order script takes requests and photos (L4-1 part B). */
   export const REQUESTS_OPEN = false;
   ```
   and in `src/components/request/open.ts` replace the constant by `import { REQUESTS_OPEN } from '../../config/requests.mjs'; export { REQUESTS_OPEN };`. The test build already looks for the value in both files.
2. When it opens: `customOrder()` in `src/lib/urls.ts` and `/custom-order/` in the URL registry.
3. `/privacy/`, together with opening:
   - What we collect: "For a custom request: what you would like made, your name and phone number, and the quantity, occasion, date, budget, email and photos if you add them."
   - Where it goes: "Photos of a custom request are kept in a private Google Drive folder. Each photo is saved again on your phone before it is sent, which removes the location and camera details in it."
   - On your device: "While a custom request has no answer from us, what you typed is kept in this browser tab, so that it can be sent again. When the request is saved, only its number and the count of its photos stay, until you finish. Photos are not kept."
   - Keeping and deleting: name the photos too. The form promises "Ask us and we delete your details and photos."
4. `requestMessage` in `src/lib/whatsapp.ts`: let the caller choose the first line. The page cuts it off now.
5. The browser tests need a build with the switch open. Move them to `tests/e2e/` and `CI_SPECS` once it is open for good.

## Owner guide

How to open the form, where requests and photos arrive, how to delete a request with its photos, and `[OWNER: how soon we reply]`.

