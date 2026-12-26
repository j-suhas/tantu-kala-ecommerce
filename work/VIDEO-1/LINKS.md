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

The new-order email has a "Came from" line, for example `Came from: direct  [utm: instagram/video/diwali]`. Read the part after `utm:`. It shows the source, the word `video` and the campaign. The word before it can say `direct` even when the customer came from your video.

The video name (`utm_content`) is stored on the customer's phone, but today it is not sent with the order, so you will not see it. To tell two videos apart, put the video in the campaign too: `--campaign diwali-reel-01`.

The shop notes only how the customer first arrived in that browser tab. If they close the tab and later come back without your link, the order will not show it.
