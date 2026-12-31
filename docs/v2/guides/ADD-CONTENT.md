# How to add to the shop

Version 0.1, 24 December 2026. First version (CONTENT-FW).

Keep this page open beside the file you are changing. Every example here is made up. Its names, prices and dates are not real ones.

## How a change goes live

A "pull request" is GitHub's way of saying "here is my change, check it before it joins the shop".

| Step | What you do | Where |
|---|---|---|
| 1. Edit | On GitHub, choose `v2` in the branch list first. Open the file, press the pencil button and make the change. When you save, choose "Create a new branch for this commit and start a pull request". | Browser |
| 2. Add photos | Make the web copies on the laptop (see "Photos and gallery"), then add them to the same branch with "Add file", "Upload files". | Laptop, then browser |
| 3. Check | The checks run by themselves on the pull request. Wait until all of them are green. On the laptop you can run `npm run check:content` before that. | Browser |
| 4. Merge | Merge the pull request into `v2`. | Browser |
| 5. Publish | The plan is a second pull request from `v2` to `main`. Merging it publishes the site. See `docs/v2/process/CI-CD.md`. | Browser |

**Never save a change directly to `main`.** GitHub opens on `main`, and a change saved there goes to the live shop without a check. Choose `v2` first, every time.

**Never merge a pull request with a red cross.** Open the failed check and read its last lines. If you cannot fix it, close the pull request: the shop does not change. Send a developer the message.

**To undo a change you merged,** open its pull request, press "Revert" and merge the new pull request that GitHub makes. Then publish again.

A text change with no new photo can be done fully in the browser. A new photo needs the laptop. The laptop needs Node 26 or newer, and `npm install` run once in the project folder.

## Rules for every product file

All products are in `src/data/products.json`. The file is one list: `[` at the start, `]` at the end, and each product between `{` and `}`.

- Paste a new product inside the list. Put a comma between two products, and none after the last one.
- Use straight double quotes (`"`) around names and text. Numbers have no quotes, no `₹`, no `%` and no comma.
- Notes and comments are not allowed in this file.
- Do not change a `slug` after the product is published. Old links would break.
- To stop selling a piece, write `"status": "sold-out"`. The page stays. Do not delete a published product or set it to `hidden` without asking a developer: its address must lead somewhere, or the checks fail.

## A product

| Field | Needed? | What to write | Example |
|---|---|---|---|
| `slug` | needed | Short web name: small letters, numbers, hyphens, at most 60 characters. Each product has its own. | `"example-blue-flower-rakhi"` |
| `name` | needed | The name customers read. | `"Example Blue Flower Rakhi"` |
| `price` | needed | Whole rupees above 0, or `null` while you have not set it. With `null` the shop shows it as sold out. | `149` |
| `image` | needed | File name of the main photo. | `"example-blue-flower-rakhi.jpg"` |
| `status` | needed | `"available"`, `"made-to-order"`, `"sold-out"` or `"hidden"`. | `"available"` |
| `tags` | needed | At least one `type:` tag. See the lists below. | `["type:rakhis"]` |
| `shortDescription` | needed, unless hidden | One line, shown under the name and by search sites. Text in quotes. Every product has its own line. | `"Example line."` |
| `description` | expected | One or two sentences for "About this piece". The check warns if empty. | `"Example text."` |
| `images` | optional | More photos for the gallery. | `["example-blue-flower-rakhi-side.jpg"]` |
| `size` | optional | Size in words. Without it customers read `[OWNER: size]` on the product page. With `showOwnerMarkers: false` in `src/config/site.mjs` the page leaves the line out. | `"4 cm wide"` |
| `discountPercent` | optional | Whole number from 1 to 99. `0` or left out means no discount. | `10` |
| `stock` | optional | How many you have, or `null` if you do not count. It limits the quantity box of an `available` piece. | `5` |
| `leadTimeDays` | optional | Days to make it, 1 to 365. The shop does not show it today. | leave out |
| `shippingClass` | optional | `"standard"` or `"large"`. | `"standard"` |
| `addedOn` | optional | Date added, year-month-day. Used to sort newest first. | `"2027-01-15"` |

Type tags: `type:rakhis`, `type:jewellery`, `type:home-decor`, `type:car-decor`, `type:office-decor`, `type:gifts-combos`.

Occasion tags (optional): `occasion:raksha-bandhan`, `occasion:ganesh-chaturthi`, `occasion:navratri`, `occasion:diwali`, or `occasion:any` for a piece that suits all of them. You can also add your own plain tags, such as `evil-eye`. The full lists are in `src/config/taxonomy.mjs`.

`stock: 0` shows an `available` piece as "Sold out" on the whole site, and nobody can order it. Put a higher number back when you have more.

```json example product
{
  "slug": "example-blue-flower-rakhi",
  "name": "Example Blue Flower Rakhi",
  "price": 149,
  "image": "example-blue-flower-rakhi.jpg",
  "images": ["example-blue-flower-rakhi-side.jpg"],
  "shortDescription": "Example line about the blue rakhi.",
  "description": "Example text. Replace it with one or two sentences about your piece.",
  "status": "available",
  "tags": ["type:rakhis", "occasion:raksha-bandhan"]
}
```

**The shop then shows:** a card in the shop list, a page at `/products/example-blue-flower-rakhi/`, and the piece on the pages for its type and occasion. Customers read "Made to order" for both `available` and `made-to-order`. `sold-out` shows a "notify me" choice in place of "Add to cart". `hidden` shows nothing.

## Photos and gallery

| Field | Needed? | What to write | Example |
|---|---|---|---|
| `image` | needed | The main photo, named after the slug, ending `.jpg`. | `"example-blue-flower-rakhi.jpg"` |
| `images` | optional | A list of more photos: the slug plus a short word. | `["example-blue-flower-rakhi-side.jpg"]` |

Do these in order.

1. Put the original photo in the `image-masters/` folder on your laptop, with the same name as in the product. JPG, PNG and WebP work. HEIC (some phone photos) does not, so save those as JPG first. This folder is not uploaded to GitHub, so keep your own backup.
2. Write the name ending `.jpg` in the product, even if the original is a PNG.
3. Paste the same product into `src/data/products.json` on the laptop too. `npm run optimize` reads the laptop's copy, and without the product there it makes no photos for it. Do not upload that laptop file: the one on GitHub already has your change.
4. Run `npm run optimize`. It makes the two web copies in `public/images/products/`. For the main photo it also makes the picture shown when the link is shared, in `public/og/`. That picture is wide, so its top and bottom may be cut off.
5. Run `npm run check:content`.
6. Add the new files to the branch of your change: `<name>.jpg` and `<name>.webp` from `public/images/products/`, and `<slug>.jpg` from `public/og/`. Upload each file into the same folder on GitHub.

`no master in image-masters/` in the list means that you do not have the original of that piece on this laptop. For pieces you did not change, that is normal.

Size: a photo at least 1400 pixels on its longest side fills the largest copy. Smaller photos are not enlarged.

Never copy photos into `public/` by hand. The pages would show a broken picture.

`npm run optimize` deletes nothing. It lists pictures no product uses. `npm run optimize -- --prune` deletes them. Read the list first: a misspelt photo name makes the real photo look unused. You never need this command to add a piece.

The gallery needs no more than the example under "A product".

**The shop then shows:** the main photo on the card, and all photos in the gallery on the product page.

## A set or combo

A set is a product like any other, with its own price and photo. Two extra fields say what is in it.

| Field | Needed? | What to write | Example |
|---|---|---|---|
| all product fields | as above | The set's own name, price and photo. You set the price; it is not added up for you. | `279` |
| `includes` | needed for a set | The `slug` of each piece, each listed once. Every piece must be a product in the file. | `["example-blue-flower-rakhi", "example-red-flower-rakhi"]` |
| `pieces` | expected | How many pieces are in the set. Two of the same piece count as two. | `2` |

First add the second piece the set uses:

```json example product
{
  "slug": "example-red-flower-rakhi",
  "name": "Example Red Flower Rakhi",
  "price": 149,
  "image": "example-red-flower-rakhi.jpg",
  "shortDescription": "Example line about the red rakhi.",
  "description": "Example text. Replace it with one or two sentences about your piece.",
  "status": "available",
  "tags": ["type:rakhis", "occasion:raksha-bandhan"]
}
```

Then the set:

```json example set
{
  "slug": "example-rakhi-pair-set",
  "name": "Example Rakhi Pair Set",
  "price": 279,
  "image": "example-rakhi-pair-set.jpg",
  "shortDescription": "Example line about the pair set.",
  "description": "Example text. Say what is in your set.",
  "status": "available",
  "tags": ["type:gifts-combos", "occasion:raksha-bandhan"],
  "includes": ["example-blue-flower-rakhi", "example-red-flower-rakhi"],
  "pieces": 2
}
```

**The shop then shows:** an ordinary product, plus "About this set: A set of 2 pieces." It does not yet list or link the pieces, so name them in `description`. If a piece in the set is hidden or sold out, the set is still on sale: mark the set `sold-out` too.

The list of pieces on the set's page: Arrives with L1-3

## A personalised piece

Add `personalisation`: a list of questions for the customer. At most 5.

| Field | Needed? | What to write | Example |
|---|---|---|---|
| `id` | needed | Short name for the question: small letters, numbers, hyphens, at most 40. No two the same. | `"initials"` |
| `label` | needed | The question the customer reads. | `"Initials"` |
| `type` | needed | `"text"` (the customer types) or `"choice"` (the customer picks). | `"text"` |
| `maxLength` | optional, text only | Longest answer, 1 to 60. Left out means 20. | `10` |
| `options` | needed for `choice` | 2 or more different choices, each at most 60 characters. | `["Red", "Blue"]` |

```json example personalised
{
  "slug": "example-initials-keyring",
  "name": "Example Initials Keyring",
  "price": 199,
  "image": "example-initials-keyring.jpg",
  "shortDescription": "Example line about the keyring.",
  "description": "Example text. Say what the customer can choose.",
  "status": "made-to-order",
  "tags": ["type:gifts-combos"],
  "personalisation": [
    { "id": "initials", "label": "Initials", "type": "text", "maxLength": 3 },
    { "id": "colour", "label": "Colour", "type": "choice", "options": ["Red", "Blue"] }
  ]
}
```

**The shop then shows:** a "Made to order" product with your questions above "Add to cart". A `text` question is a box with the longest answer under its label. A `choice` question is a list to pick from. The customer has to answer all of them before the piece goes into the cart.

You find the answers under the piece in the cart, in the Google Sheet (tab **OrderItems**, column `personalisation`) and in the email about the order.

## A collection

A collection is a page that gathers pieces by their tags. Add it in `src/config/collections.mjs`, between `[` and `]` of `COLLECTIONS`. A new product with the right tags joins by itself.

| Field | Needed? | What to write | Example |
|---|---|---|---|
| `slug` | needed | Web name of the page, different for each collection. | `"evil-eye-rakhi"` |
| `title` | needed | Heading customers read. | `"Evil eye rakhis"` |
| `blurb` | needed | One or two sentences under the heading. | `"Example text."` |
| `query` | needed | Which pieces: `types`, `occasions`, `tags`. A piece must match each one you fill in. Inside one list, any match counts. Write types and occasions here **without** `type:` or `occasion:` in front. | `{ types: ['rakhis'], tags: ['evil-eye'] }` |

Two ideas to copy later (not decided): evil eye and shankh. Your products already carry the tags `evil-eye` and `shankh`.

```js
{
  slug: 'shankh-rakhi',
  title: 'Shankh rakhis',
  blurb: 'Example text. Say what these have in common.',
  query: { tags: ['shankh'] },
}
```

**The shop will show:** one page per collection, at `/collections/shankh-rakhi/`.

**Watch out:**

- `occasions` takes only pieces tagged for that festival, not everyday pieces (`occasion:any`).
- One type alone is refused: the shop has type pages for that. The check also tells you when a collection shows exactly the same pieces as another page.
- A collection with nothing to show has no page. The check says so, and the rest of the shop goes live.

Collection pages: Arrives with L1-4

## A festival

Festivals are in `src/config/campaigns.mjs`, between the `[` and `]` of `CAMPAIGNS`. This file is public: never put sales goals or other business figures in it.

| Field | Needed? | What to write | Example |
|---|---|---|---|
| `id` | needed | Your name for this one run: small letters, numbers, hyphens, at most 60 characters. Never reuse it. | `'example-diwali-2027'` |
| `name` | needed | What you call it. | `'Example Diwali 2027'` |
| `occasionTag` | needed | One of the four occasion tags (not `occasion:any`). | `'occasion:diwali'` |
| `startISO` | needed | When it starts showing. | `'2027-10-01T00:00+05:30'` |
| `cutoffISO` | needed | Last moment to order so the parcel arrives in time. Ordering stays open after it. | `'2027-10-20T23:59+05:30'` |
| `endISO` | needed | When it stops showing. | `'2027-10-29T23:59+05:30'` |
| `bannerText` | needed | One line at the top of the site, at most 80 characters. | `'Example banner line'` |

Times are India time: year-month-day, `T`, 24-hour time, then `+05:30`. The order must be start, cutoff, end. Two entries for the same occasion must not overlap. Separate two festivals with one comma. If your text has an apostrophe, put it in double quotes.

```js example festival
{
  id: 'example-diwali-2027',
  name: 'Example Diwali 2027',
  occasionTag: 'occasion:diwali',
  startISO: '2027-10-01T00:00+05:30',
  cutoffISO: '2027-10-20T23:59+05:30',
  endISO: '2027-10-29T23:59+05:30',
  bannerText: 'Example banner: order by 20 October',
}
```

**The shop then shows**, from the start to the end you wrote, by itself:

- your banner line at the top of every page, until the cutoff;
- on the page of that occasion, a band with the name of the occasion, the last order date and the time left. After the cutoff it says that festival orders have closed and that pieces can still be ordered.

**Tag the pieces first.** A festival shows only while at least one piece that is not hidden or sold out has its occasion tag. Otherwise nothing of it appears, and `npm run check:content` says so: `The festival "Example Diwali 2027" is hidden: no piece on sale has the tag occasion:diwali.`

If two festivals run at the same time, the banner shows the one with the nearest cutoff. When a festival is over, you can leave its entry in the file.

## A season

The season is one word in `src/config/seasons.mjs`. Today it decides one thing: which big picture stands at the top of the home page, and only when that season has a picture of its own.

| Field | Needed? | What to write | Example |
|---|---|---|---|
| `activeSeason` | yes | One of `raksha-bandhan`, `ganesh-chaturthi`, `navratri`, `diwali`. Keep the quotes. | `'raksha-bandhan'` |
| `HOME_SCENE` | yes | The big picture for every season without its own: `image`, `phoneImage` and `alt`. See "The big picture on the home page". | See the file |
| `SEASON_HOMES` | no | One entry for each season you want to arrange yourself. `scene` is the big picture of that season. `featured` is a list of pieces that the page does not use yet. | See below |

**The shop will show:** the picture of that season, or the usual one (`HOME_SCENE`) if the season has none. The order of the pieces does not follow the season yet, and the four pieces under the collections are written in `src/pages/index.astro`.

**Watch out:**

- The season does not follow the festival dates. When a festival starts, change both: the festival in `campaigns.mjs` and the season here.
- Before you hide a product, take it out of `featured`. Otherwise the check stops and names it.

## The big picture on the home page

You need one wide picture (16:9, best 2560 pixels wide or more) and a closer cut of it for phones (4:3). On a computer the headline stands on the left side of the picture, so keep the left 45% empty and light. Keep everything that matters in the middle half of the height: computers cut off up to a quarter at the top and at the bottom.

A picture made with AI may show materials, tools or a mood. It must never show a finished piece or a person making one.

**1. Make the web copies** on the laptop. The first name is for the wide picture, the second for phones:

```powershell
npm run scene -- "C:\Pictures\diwali-lamps.png" diwali-lamps
```

```powershell
npm run scene -- "C:\Pictures\diwali-lamps.png" diwali-lamps-phone 0.485 0.994 0.16 0.84
```

The four numbers are the part that phones show: left, right, top and bottom edge, each from 0 to 1. These four fit a picture with its objects on the right. If you have a separate phone picture, use that file and leave the numbers out. The copies are written to `public/images/home/`: add all of them to your branch, in that folder, together with step 2. Give a new picture a new name: with a name that exists, the copies replace the old picture.

**2. Write the names** in `src/config/seasons.mjs`, without a width or ending. To change the usual picture, edit `HOME_SCENE`:

```js example scene
export const HOME_SCENE = {
  image: 'diwali-lamps',
  phoneImage: 'diwali-lamps-phone',
  alt: 'Three clay lamps and orange thread on a dark cloth',
};
```

For one season only, leave `HOME_SCENE` as it is and add a `scene` under `SEASON_HOMES`. It shows while `activeSeason` is `'diwali'`. If the season already has an entry, as `'raksha-bandhan'` does, put `scene: { ... },` inside that entry. Never write the same season twice:

```js example scene
export const SEASON_HOMES = {
  // keep the entries that are already here
  diwali: {
    scene: {
      image: 'diwali-lamps',
      phoneImage: 'diwali-lamps-phone',
      alt: 'Three clay lamps and orange thread on a dark cloth',
    },
  },
};
```

**3. Check and look** before you merge. Run `npm run check:content` on the laptop: it names a missing file or a missing `alt`. Then run `npm run uat`, or open the preview link on the pull request, and try phone, tablet and computer width. A picture for one season shows only while that season is the active one. The checks on the pull request also fail when the left side of the picture is too dark for the headline: use a lighter picture.

## Small settings

Change only the value after the colon. Keep the quotes and commas. The content check does not read `site.mjs` and `legal.mjs`, so look twice:

- Type a number as digits only: no quotes, no `₹`, no comma.
- If your text has an apostrophe, put the whole text in double quotes.
- Delivery charges and offers change what customers pay. Ask a developer to look at that pull request before you merge it.

| What | File and line | What it changes |
|---|---|---|
| Order on the site or on WhatsApp only | `src/config/site.mjs`, `ordering` | `'site'`: customers order and pay on the site. `'whatsapp'`: the cart shows the total and the customer sends the order on WhatsApp. |
| Days a parcel takes | `src/config/site.mjs`, `delivery` → `dispatchDays`, `transitDaysMax` | Nobody reads these numbers. While a festival runs, the cart warns when a parcel may come too late. |
| Delivery wording | `src/config/legal.mjs`, `deliveryTimes` | The sentence on the shipping page. |
| Seller and care details | `src/config/legal.mjs`, `sellerName`, `sellerAddress`, `careEmail`, `carePhone`, `grievanceContact`, `grievanceTimes` | Contact and policy pages. |
| Other policy facts | `src/config/legal.mjs`, `updatedOn` (year-month-day, `'2027-01-15'`), `notShippedTo`, `cancelBeforeMaking`, `analytics` | Policy pages. |
| Contact links | `src/config/site.mjs`, `whatsapp`, `instagram`, `facebook`, `email` | Links on the site. |
| Stock | `src/data/products.json`, `stock` | See "A product". |

While a line in `legal.mjs` is empty (`''`), the page shows an `[OWNER: ...]` note there. Fill it only with a fact you are sure of. The payee line (`confirmPayee`) and the UPI ID decide where money is named and sent: ask a developer.

`src/config/settings.mjs` holds the settings of the cart: `standard` (delivery charge), `freeAbove`, `fee` under `giftWrap`, and `offers` (`auto` and `codes`). The cart, the offer bar, the product pages, the shipping page and the order script all use it. Change the `label` of an offer with its numbers: customers read the label. The offer bar shows only while a piece without its own discount can get the offer. Leave `shipping` and `coupons` in `site.mjs` as they are: only the old order script reads them.

### The Settings tab of the Google Sheet

Once the Sheet is connected to the site, its Settings tab wins over `settings.mjs`. It holds the delivery charge, the free delivery amount, the gift wrap fee, the bulk limits, the offers and the codes. A change there reaches the site only after the site is built again. If a value is not allowed, the build stops and the live site stays as it was. The message names the value or lists the limits; then compare each row of the tab with that list. If the Sheet cannot be reached, the site is built with `settings.mjs`, so keep the two the same.

Anyone can read your codes: they are in a public file of the site, also before their first day. Give a code a last day and a minimum order, and do not use one for a discount meant for one person.

## A link for a video

Give each video its own link. A customer who taps it lands on the right page of the shop.

### Make a link

On Windows, right-click the shop's folder and choose **Open in Terminal**. The first time only, type `npm install` and wait until it is done (this needs Node 26 or newer). Then type the line below, with your own words in place of `<page>` and `<video name>`, and without the `<` and `>`:

```
node scripts/video-link.mjs <page> <video name>
```

- `<page>` is a festival (`raksha-bandhan`, `ganesh-chaturthi`, `navratri`, `diwali`) or a product. For a product, use the last part of its page address: for `/products/pastel-rainbow-rakhi/` it is `pastel-rainbow-rakhi`.
- `<video name>` is your own short name, such as `reel-01`. Use English letters, numbers, hyphens, dots and underscores, with no spaces. Start with a letter or a number. Use 60 characters or fewer, and do not put a long number in it.

The link appears on the next line. Copy all of it. Open it once before you post it: the command knows the products on this computer, which may be newer than the shop that is online.

If you type a page that does not exist, the command lists the pages you can use. Hidden products get no link.

### Three examples

A Diwali reel on Instagram:

```
node scripts/video-link.mjs diwali reel-01
```

`https://tantukala.embox.in/occasions/diwali/?utm_source=instagram&utm_medium=video&utm_campaign=diwali&utm_content=reel-01`

A Raksha Bandhan video sent on WhatsApp:

```
node scripts/video-link.mjs raksha-bandhan rakhi-video-02 --source whatsapp
```

`https://tantukala.embox.in/occasions/raksha-bandhan/?utm_source=whatsapp&utm_medium=video&utm_campaign=raksha-bandhan&utm_content=rakhi-video-02`

A YouTube video about one product, with a campaign name of your own:

```
node scripts/video-link.mjs pastel-rainbow-rakhi unboxing-01 --source youtube --campaign rakhi-unboxing
```

`https://tantukala.embox.in/products/pastel-rainbow-rakhi/?utm_source=youtube&utm_medium=video&utm_campaign=rakhi-unboxing&utm_content=unboxing-01`

`--source` can be `instagram`, `whatsapp`, `google`, `youtube` or `facebook`. Without it the link says `instagram`. Without `--campaign` the link uses the page's name.

### What you will see with an order

In the Google Sheet, tab **Orders**, look at the column `source` of the order. For the Diwali reel above it holds `utmSource=instagram`, `utmMedium=video`, `utmCampaign=diwali` and `utmContent=reel-01`, the name of your video. An empty cell means that the customer came without such a link. The email about the order does not show it.

The shop notes only how the customer first arrived in that browser tab. If they close the tab and later come back without your link, the order will not show it.

## The check says ...

Run `npm run check:content`. Errors are at the end. Each one names the product, the field and what to write. Fix the first one, then run it again. In the messages below, `blue-rakhi` and the line numbers are examples.

### The file is broken (a typing slip)

Look at the line number in the message, and at the line above it.

| The message says | What to do |
|---|---|
| `a comma is missing at the end of this line` | Add the comma. |
| `remove the comma after the last entry, before }` | Remove it. |
| `curly quotes (“ ”) do not work; type straight quotes (")` | Retype the quotes. Phones and Word often make curly ones. |
| `write only the number, without quotes, % or ₹` | Write `149`, not `"149"` or `₹149`. |
| `a number is written without commas: 1000, not 1,000` | Remove the comma. |
| `notes and comments are not allowed in this file` | Remove the note. |
| `a { is missing before "slug"` or `a } (and a comma) is missing before this {` | Compare with a product that works. |

If it is hard to see, undo your change, copy the example from this guide again and change every value in it.

### A name or value is wrong

| The message says | What to do |
|---|---|
| `is not a field name; did you mean "shortDescription"?` | Fix the spelling of the field. |
| `is not a field name, so the shop would ignore it` (a name such as `discount`, `offer`, `salePrice` or `mrp`) | Write the full price in `price`. For a discount add `discountPercent`, such as `10`. Delete the other name. |
| `shortDescription: empty` | Write one short line about this product. |
| `shortDescription: they all have the same line` | Give each product named in the message a line of its own. |
| `price: "149" must be a whole number of rupees above 0` | Remove the quotes. Use `null` if there is no price yet. |
| `is not a known status; write "available", "made-to-order", "sold-out" or "hidden"` | Use one of the four. |
| `unknown type "type:rakhi"; did you mean "type:rakhis"?` | Copy the tag from the list above. |
| `needs at least one type: tag` | Add a type tag. |
| `slug: two products use it` | Give the newer one a different slug. |
| `"abc" is not a product` (under `includes`) | Copy the piece's `slug` exactly. |
| `campaign "...": endISO must be after cutoffISO.` | Fix the dates in `campaigns.mjs`. |
| `must be a real date and time in India time` | Write it like `2027-10-20T23:59+05:30`. |

### A photo is wrong

| The message says | What to do |
|---|---|
| `file "red.jpg" not found in public/images/products/` | Check the spelling and capitals. Put the original in `image-masters/` and run `npm run optimize`. |
| `.webp" is missing beside` | The photo was copied by hand. Do the photo steps above. |
| `must be a plain file name, without any folder` | Write only the file name. |
| `has no files in public/images/home/` | The big picture: check the spelling of its name in `seasons.mjs`, or make the web copies with `npm run scene`. |
| `is missing in public/images/home/` | One web copy was not added. Add the file the message names, or run `npm run scene` again. |
| `alt is missing. Write one sentence that says what the picture shows` | Write that sentence for the big picture in `seasons.mjs`. |

### Warnings (the change still goes through)

These are worth a look. Other warnings in the report are hints for developers.

| The message says | What to do |
|---|---|
| `description: empty, so the page shows no text there` | Write one or two sentences. |
| `has a space at the start or end` | Delete the space. |
| `but customers still see ... on sale` | Mark the set `sold-out`. |
| `the set includes at least 2 pieces but says 1` | Correct `pieces`. |

### Another check fails on GitHub

| The message says | What to do |
|---|---|
| `published URL(s) are neither built nor redirected` | The lines under it name the product or page. A published product was deleted, hidden or renamed, or no shown product has that type tag any more. Put it back and use `sold-out`, or ask a developer to add a redirect. |
