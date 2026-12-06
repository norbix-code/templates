# Electron

## What it is

Electron is a web shop for people who make things. It is built around three
skills: **learn to solder** (irons, solder, and solder-it-yourself kits: a
radio, a dice, a clock, a robot, a watch), **3D print your parts** (printers,
filament, heat-set inserts, magnets) and **build projects** that put the two
together with ESP32, Arduino and Raspberry Pi boards, sensors and modules: for
the garden, the garage, the sauna and your wrist. Its heart is the **blog of
projects and guides** (15 posts in both languages), each ending in a parts list
that goes to the cart in one click, and **bundles**: one project in one box,
cheaper than its parts, and **makers**: fictional creators who show a build
start to finish (a harbour tug, a robot arm, an e-paper clock…) with a dated
build log, what they learned, what they printed, and every part with
alternatives, ready for the cart. Around it, everything a real shop needs: product pages with variants,
aisles with filters, a cart with promotions, customer accounts and order
history, checkout to **DPD or Omniva parcel lockers** or a courier, payment,
**warehouse stock** with low-stock alerts, **cart reminders** for unpaid
orders, and a **Monthly learning kit box**. It speaks **Lithuanian (default)
and English**, and its prices come from the **market**: what Lithuanian shops
charge for the same product and what it costs to buy from suppliers
(AliExpress; Temu blocks automated reading), kept in a Price Tracker and turned into prices within a
margin floor.

It is the story of a small shop that leaves a hosted shop platform (Shopify,
Magento) and runs **its own shop**: the shop owner's AI tool builds the shop
from this repo, and [Norbix](https://norbix.ai) is the whole backend: accounts,
data, stock, emails, workflows, the scheduler and payments. No monthly app
fees, no plugin for every feature, and the code and data are theirs. It is a
working example, not a finished product.

![The home page](screenshots/01-home-desktop.png)

## Run it with your AI tool

1. **Create a project in Norbix** ([cloud.norbix.ai](https://cloud.norbix.ai))
   and connect your AI tool to it: Project → Integrations → **Connect your AI**,
   copy the prompt into your AI tool.
2. **Point your AI tool at this repo** with this prompt (put in your project id):

   ```text
   Clone https://github.com/norbix-code/templates, work in its electron folder,
   read electron/README.md and electron/setup/README.md, and set this shop up
   in my Norbix project <pr_…>. Ask me before you create test users or connect
   anything that costs money.
   ```

3. **What it will do and ask you.** It signs the Norbix CLI in (you approve in
   the browser), runs `npm run setup` (13 collections, a category taxonomy,
   roles, 5 email templates, 9 workflows, 2 scheduled tasks, sandbox email) and
   `npm run seed` (59 products, 94 variants with stock, 6 bundles, 3
   promotions, the monthly box). Then it asks you:
   - whether to make two **test logins** (a customer and a warehouse person);
   - whether to connect a **payment provider** in test mode (Montonio or
     Neopay; you create its sandbox account and put the keys into Norbix
     Cloud yourself). Without one, the payment step is simulated and says so;
   - whether to connect **real email** (SendGrid) and a **storage bucket** for
     product photos. Both are optional.

## Run it yourself

You need Node.js 22.18 or newer, the Norbix CLI (`npm i -g @norbix.ai/cli`) and
a Norbix project.

```bash
npm install
cp .env.example .env.local        # put in PROJECT_ID (and NORBIX_CLI_PROFILE, NORBIX_REGION)
norbix login --project <pr_…>     # once
npm run setup -- --dry-run        # what it will change
npm run setup                     # makes everything; writes API_KEY and the ids into .env.local
npm run seed                      # the catalogue (Lithuanian and English)
npm run prices                    # prices from the market (setup/seed/market-prices.json or your Price Tracker)
npm run profit                    # rough profit estimate → docs/profit-estimate.md
npm run dev                       # http://localhost:3215
```

With Docker (after `npm run setup` and `npm run seed`):

```bash
docker compose up                 # http://localhost:3215
```

Stack: Node 22+ server (`server/`, plain `node:http`, TypeScript run directly by
Node) and a React 19 app built with Vite 8, React Router 7, Tailwind CSS 4 and
Headless UI 2; `@norbix.ai/ts` 4.87. **It differs from the other templates**
(Next.js, from the Norbix admin starter): Electron keeps the stack of the shop
it was rebuilt from, a Vite + React shop with its own small Node server, which
suits a shop well: one server that checks every price and stock count. One
difference from that shop: it rendered its pages on the server (for search
engines); Electron renders them in the browser to stay short and readable. Add
server rendering (or a static product feed) before you rely on search traffic.

## Deploy

```bash
docker build -t electron-shop .
docker run -p 3215:3215 --env-file .env.local -e APP_URL=https://shop.example.com electron-shop
```

The image runs on any container platform (it is the Node server with the built
app; no other service). Set these variables there: `PROJECT_ID`, `API_KEY`,
`APP_URL`, `STAFF_ROLE_ID`, `ORDER_PAID_WORKFLOW_ID`,
`RELEASE_ORDER_WORKFLOW_ID`, `BOX_ORDER_WORKFLOW_ID`, `FILES_INTEGRATION_ID`
(for the makers' downloads, when a storage is connected), and for real payments
`PAYMENTS=norbix`, `PAYMENT_INTEGRATION_ID`, `PAYMENT_PROVIDER` (and
`PAYMENT_TEST_MODE=false` only with live keys: until then the shop says "test
mode"). `GET /api/config` answers which mode runs (`payments`: `simulated` or
`norbix`; there is no `/api/health`). Then run
`APP_URL=https://… npm run setup` once: it saves the new address in Norbix
(links in emails, the allowed origin). With an `https://` `APP_URL` in
production the server also sends `Strict-Transport-Security`. The API key expires after 90 days:
`npm run setup -- --new-api-key` issues a new one.

## Use it

Step by step, with screenshots: [docs/how-to-use.md](docs/how-to-use.md).

Test logins exist only if you agreed to make them (`npm run seed -- --users`);
their emails and passwords are in your git-ignored `demo-logins.local`. Without
them, shop as a guest: the whole buying flow works without an account.

| Desktop | Phone |
| --- | --- |
| ![Bundle](screenshots/04-bundle-robot-starter-desktop.png) | ![Bundle](screenshots/04-bundle-robot-starter-phone.png) |
| ![Checkout](screenshots/06-checkout-desktop.png) | ![Checkout](screenshots/06-checkout-phone.png) |

## How it works

The data model and the flow of an order through the workflows:
[docs/how-it-works.md](docs/how-it-works.md).

| Need | Norbix module |
| --- | --- |
| Customer accounts, sign-in, password reset | Membership |
| Catalogue, variants, bundles, promotions, stock, orders, blog posts, creators and their builds | Database (13 collections, a category taxonomy) |
| Who may do what (the shop server, the workflows, warehouse staff) | Roles and policies, service users |
| Order paid → email; payment received → order paid | Workflows, a payments trigger |
| Cart reminders at 24 h / 48 h, stock back at 72 h | Scheduler + workflows |
| Low-stock email to the warehouse | Database trigger + workflow |
| Monthly learning kit box | Scheduler + workflow |
| Payments (Montonio / Neopay, test mode) | Payments |
| Emails with the brand colours | Email (sandbox "Test Me" by default) |
| Product photos and the makers' files (optional) | Files (your S3 bucket, keyless) |
| Lithuanian and English: products, categories, bundles, emails | Project languages, translatable fields `{"lt": …, "en": …}`, email templates with two translations |
| The shopper's language on their account | Membership (`userGeneralInfo.language`) |
| Competitor and supplier prices, history | A second Norbix project, Price Tracker (watch items, sources, price snapshots); `npm run prices` |

### Design notes

The look follows **the storefront Electron was rebuilt from** (a real shop
that left a hosted platform), with Electron's colours and electronics wording;
none of that shop's name, texts, photos or prices are here:

- the announcement bar; a header with the menu left, the **word mark in the
  middle** and search / account / cart right; a soft footer with a wave;
- Outfit for headings, Inter for text, generous white space, products on
  **tinted image wells** with small badges, an uppercase brand line above the
  name, the price bold;
- the home page order: hero, the aisles as round tiles, a "not sure?" band,
  **bundles by goal with image and text taking turns** (the shop's routines), a
  dark trust bar, "how it works" in three steps, popular products with tabs;
- the product page: picture left; right the aisle, the name, the price, the
  options as **pills** (the chosen one dark, each with its price), a stock dot
  with the delivery time, an offer box, a quantity stepper and **one wide buy
  button with the price in it**, a 2 × 2 trust block, tabs;
- checkout: **numbered sections** (your details, delivery, confirm), delivery
  as four option cards (DPD / Omniva, locker / courier) with their price, a
  locker search, and the order summary in a box on the right;
- the cart drawer with a free-delivery bar.

From **electronics shops** (patterns only, looked at anodas.lt, lemona.lt and
senukai.lt; no text, images, logos or layouts copied):

- a **mega menu** by aisle, and search that also finds a product code;
- **spec filters with counts**: availability, brand, connectivity (Wi-Fi,
  Bluetooth, Thread, Zigbee), logic voltage, interface (I²C, SPI, UART,
  Qwiic…), programming (Arduino IDE, MicroPython, Linux…), memory (RAM), level;
  chips for the chosen filters, sort, "showing n of m", grid / list;
- on every card: the **product code**, two **key specs**, the **stock and
  delivery time**, a **Compare** tick (up to three, side by side on /compare);
- discount and "last n" badges; a **specs table** tab; **"frequently bought
  together"** with "add all"; a **trust bar** (lockers, shipping time, returns,
  warranty) and payment methods in the footer.

Product pictures: **29 products have a real, licensed picture**, the rest our
own drawings. The pictures are Wikimedia Commons photos under licences that let
a shop use them (CC0, CC BY, CC BY-SA), and official images from the three
brands whose own sites allow it (Arduino and Seeed Studio under CC BY-SA 4.0,
micro:bit for genuine products). Each one is listed with its author, licence
and source in `setup/seed/photos.json`; the product page shows that credit
under the picture. `npm run photos` fetches them into `setup/seed/photos/`
(800 px JPEG); setup puts them in the files storage, published, and writes the
link and credit onto the product. No picture comes from a competitor or a
marketplace. The other brands either forbid it, say nothing, or tie it to a
reseller agreement (Bambu Lab, Creality, ELEGOO, Espressif, Prusa, Polymaker,
SUNLU, eSUN, Adafruit, Raspberry Pi, …): with that agreement, or your own
photos, add them to `photos.json` the same way. Products without one show the
drawing (`npm run images`, `scripts/draw-products.mjs`): one studio style,
seen from above, no logos. The drawings also stay in collages, the cart and
compare, which are made for transparent pictures.

**Preview pictures, on your own computer only.** To see the shop with real
pictures before you have the rights to them (from your suppliers, or a
reseller agreement), list them in a git-ignored `photos.preview.local.json`
and start with `PREVIEW_PHOTOS=true npm run dev`:

```json
{ "products": { "adafruit-bme280": { "image_url": "https://…jpg", "page": "https://…" } } }
```

They are only linked (the browser loads them from where they are): never
downloaded, stored in Norbix or committed, never shown by a production server
(`NODE_ENV=production`), and the product page marks them "preview picture, not
licensed". A licensed photo always wins. `server/preview.ts`.

**Switch a category off.** In Norbix → Database → Taxonomies → Product
categories, each category has **On sale**. Off hides it from the menus, its
products, and the bundles that use them; a path (Solder, Print, Build) whose
categories are all off disappears from the home page. Checkout prices from the
same list, so a hidden product cannot be bought. Setup writes the switch once
(`active` in `setup/norbix/taxonomies/categories.json`); after that it is
yours, and setup leaves it alone.

## Change it

Ask your AI to change the files in `setup/norbix` and run `npm run setup` again:

- **A field**: `setup/norbix/schemas/<collection>.json`, then use it in
  `server/` (e.g. a "weight" on variants for courier prices).
- **A role**: `setup/norbix/roles/*.json` (each has a plain-words note).
- **An email**: `setup/norbix/templates/*.mjml` and `templates.json`.
- **A workflow step**: `setup/norbix/workflows/*.yaml` (each step has an
  `about:` line), e.g. an SMS when the parcel is in the locker.
- **A promotion**: a record in the `promotions` collection (coupon, multi-buy,
  gift); the rules are in `src/domain/pricing.ts`.
- **How prices follow the market**: `setup/norbix/pricing.json` (minimum
  margin, how far below the cheapest Lithuanian shop, rounding), then
  `npm run prices -- --dry-run` and `npm run prices`.
- **A text on the pages**: English in the code, Lithuanian in
  `src/i18n.lt.ts` (`npm test` fails if one is missing). A third language:
  add it to `setup/norbix/project.json`, a dictionary next to `i18n.lt.ts`,
  and its values in the catalogue and the email templates.
- **Products, prices, stock**: in Norbix Cloud, or `setup/seed/catalog.json`
  and `npm run reset`.

## What is real and what is not

Real, on Norbix, and tested on a live project (2026-12-05): the catalogue,
stock and orders in the database; prices, discounts and stock checked on the
server; all-or-nothing stock holds with conditional writes; guest checkout to
DPD / Omniva lockers; the workflows "Order paid", "Cart reminders" (both
emails, the 10% code, the restore link), "Release order" (stock back after the
hold), "Low stock alert" and "Box order" (a monthly box order), all with their
emails rendered in the sandbox (see `screenshots/20-24`); the account and
warehouse pages refuse anyone without the right login; the keyless S3 storage
is connected.

Built but **not yet tried with a real login** (test logins are made only with
your yes, `npm run seed -- --users`): customer sign-up and sign-in, order
history, starting and pausing a monthly box from the account page, and the
Warehouse page (restock, book shipment).

Not real, on purpose:

- **Payments are simulated** until you connect Montonio or Neopay in test
  mode. The Pay button then runs the same workflow a real payment runs, and
  every page says it is simulated. The real path (`PAYMENTS=norbix`) is
  written but **not yet tested with a provider**: it needs the owner's sandbox
  keys.
- **Emails go to the Norbix sandbox** ("Test Me"): they are made and visible in
  Cloud → Emails, nobody receives them. SendGrid can be prepared with a
  placeholder key.
- **Parcel booking with DPD / Omniva is simulated** (a made-up tracking number
  starting with `SIM-`). The locker directories are real public data from the
  carriers (`npm run lockers`).
- **The monthly kit box is not card-on-file billing.** Norbix Payments has no
  saved-card charging, so each month's box is an order the customer pays.
- **The catalogue**: real products (names and public specs; our own short
  descriptions in Lithuanian and English). **Prices follow the real
  Lithuanian market of 2026-12-05** (`setup/seed/market-prices.json`:
  anodas.lt, lemona.lt, varle.lt, pigu.lt, rde.lt and others, read by hand from
  their public pages), within the margin rules. Purchase costs come from
  AliExpress listings of the same day: mostly search-result "from" prices and
  clones, so the cost is known only for generic parts; original branded boards
  have no trustworthy supplier price there (Raspberry Pi resellers even ask
  more than the Lithuanian retail). Stock counts are made up. Prices go stale:
  re-read them and run `npm run prices`.
- **Suppliers** are in the Norbix collection `suppliers` (written by
  `npm run prices`): one row per supplier listing with its link, price,
  shipping (often unknown), the date it was read, the landed cost, the shop
  price and the margin. A row qualifies when it is the same product (an
  original for a branded board) and leaves at least 20% of the shop price
  (`supplierMinMargin` in `setup/norbix/pricing.json`, both prices with VAT).
- **Temu** could not be read automatically (it shows a CAPTCHA to automated
  readers). Add what you read there yourself:
  `setup/seed/supplier-research/temu.example.json` shows the shape, then
  `npm run prices -- --import <file>`; the Temu rows sit next to the
  AliExpress ones.
- **Photos**: 29 of 107 products, see the product pictures section; the
  rest are drawings.
- **The blog posts** were written for this template (by an AI tool, from
  public product facts). The code sketches were not run on hardware: check
  pins and libraries before you publish them as your own. The sauna project
  only measures and alerts; it never switches the heater.
- **The makers and their builds** are fictional people and stories, written
  for this template by an AI tool; the code in the build logs was not run on
  hardware. A creator is a profile record, not an account (city and country
  are translated by the shop's word list, `src/i18n.lt.ts`).
- **The makers' files** (MIT licence, free to download) are real but simple.
  The print files are plain shapes made by `npm run designs` (trays, cups,
  tubes, a cone, a case with a window), checked as closed meshes by the tests
  and by Bambu Studio. They are not the exact parts in the stories, and the
  tug hull, the robot arm, the dice cases and the drip manifold have no file;
  each build page says what is and is not there. The firmware (Arduino C++ and
  MicroPython) was written for this template: the Python passes a syntax
  check, the Arduino sketches were not compiled, and nothing was run on
  hardware. There are no paid designs: a design you pay for is a digital item
  without a parcel, which the cart and orders do not handle yet.
- **Shop policies on the pages** (ships in 1 working day, 14-day returns,
  2-year warranty, order by 14:00) are example wording for a template: change
  them to your own.
- **Shop data**: the demo customers are fictional (example.com addresses).

### Norbix gaps found while building it

- Workflow sandbox dates: `DateTime.Ticks`, `TimeSpan.TotalMilliseconds` and
  `DateTime.Millisecond` are not available, and `Nbf.HoursBetween` returns
  whole hours. Unix milliseconds = `HoursBetween(1970, now) * 3600000 +
  Minute * 60000 + Second * 1000`.
- A schema string with `format: date-time` is refused; times are integers.
- A policy for payments is written `payment:…` (`payment:read` on
  `…:payment:*:*`), while the CLI and the module are called "payments".
- A taxonomy field is stored with the taxonomy's name (`product-categories`),
  not its `txn_…` id.
- `tags` (string array) items may not have `maxLength`.
- Norbix Payments: payment orders with a hosted checkout (Montonio, Neopay);
  no recurring or saved-card charges.

## Licence

MIT, see [LICENSE](LICENSE).
