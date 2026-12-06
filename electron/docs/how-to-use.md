# How to use Electron

Electron is a web shop for electronics: boards, sensors, robot parts and
learning kits. It runs at `http://localhost:3215` (`npm run dev`).

## As a customer

### Find something

- **Bundles** (first tab): a first project in one box, cheaper than its parts.
  Each bundle page lists what is inside, with links to each part.
- **Shop** (top left) opens a menu of the six aisles: Microcontrollers,
  Single-board computers, Sensors, Motors and robotics, Learning kits,
  Accessories. In an aisle, filter by availability, brand, connectivity,
  logic voltage, interface, programming language, memory and level (each with
  how many products match); sort by price or name; switch grid / list. On a
  phone the filters open from the "Filters" button.
- **Search** (magnifier, top right) shows matches as you type: "pico",
  "servo", or a product code such as `EL-PI5-8GB`.
- **Compare**: tick "Compare" on up to three products; a bar at the bottom
  opens them side by side.

![An aisle with filters](../screenshots/02-aisle-sensors-desktop.png)

### Pick a project

**Projects** (`/blog`) holds the guides, grouped by the three paths (learn to
solder, 3D print your parts, build projects) and by theme (garden, garage, at
home…). Every guide ends with **What you need**: each part with its price and
stock, a + to add one, and **Add all to cart**. When a guide has a bundle, it
is offered next to the list.

![Projects and guides](../screenshots/13-projects-desktop.png)

![A guide with its parts list](../screenshots/14-post-sauna-monitor-desktop.png)

### See what makers built

**Makers** (`/makers`) shows the creators and their builds, finished or still
being built. A build page has the facts (level, hours, printing time and
filament, dates), the dated **build log**, **What I learned**, **What I
printed**, and **Make your own: the parts** with quantities. Under a part,
**Also works** lists substitutes; when a part is sold out, **Add all** takes
the first substitute in stock instead. Things the shop does not sell are listed
apart. **Files to make your own** lists the print files (STL), the code, the
pin table and the licence, each with a **Download** button, and says what the
files leave out. A creator's page shows their skills and all their builds.

![Makers and their builds](../screenshots/15-makers-desktop.png)

![A build](../screenshots/16-build-harbour-tug-desktop.png)

### Choose and add

On a product page pick the version (RAM size, pack size, length…), see the stock
and when it ships, and add it with the wide orange button. The tabs hold the
description, a specs table and delivery; below are "frequently bought
together" (add all with one click), the bundles it is in and more from its
aisle. The cart slides in from the right with a free-delivery bar.

![A product with variants](../screenshots/03-product-raspberry-pi-5-desktop.png)

### The cart and its offers

- **Parts bin**: three different sensors, motor parts or accessories → 10% off them.
- **Code** `MAKER10`: 10% off single items (not bundles; never together with Parts bin).
- **Free jumper wires** from €60 (you can say "No gift, thanks").
- **Delivery**: parcel locker €2.99, courier €4.99, free from €75.

![The cart](../screenshots/05-cart-desktop.png)

### Check out

Three numbered steps: **1 your details**, **2 delivery**: a DPD or Omniva
parcel locker (choose a city, search a street or shop) or a courier to an EU
address, and **3 confirm**. Tick "remind me" if you might
not finish paying. "Place order and pay" holds your parts for 72 hours and
opens the receipt page.

![Checkout](../screenshots/06-checkout-desktop.png)

### Pay

On the receipt page press **Pay**. In this demo the payment is **simulated**
(the button says so): the order becomes Paid and a confirmation email is made
(in the Norbix sandbox, Cloud → Emails). With a real provider connected
(Montonio or Neopay, test mode) you go to the provider's page and come back.

![Paid](../screenshots/08-order-paid-desktop.png)

### Forgot to pay?

If you ticked "remind me": after 24 hours an email with a link back to your
cart, after 48 hours a second one with a 10% code (`COMEBACK-…`). After 72
hours the order is cancelled and its parts go back on the shelf. The link has a
"Stop the reminders" button.

### Your account

**Sign in** (top right) to see your orders and pay a monthly box. Create an
account with your email and a password of 12+ characters; "Forgot password?"
emails a reset link. The language you pick (**LT | EN** in the header or on
the account page) is kept in this browser and on your account, so it follows
you to any device you sign in on. Lithuanian is the default.

**Test logins:** `npm run seed -- --users` makes a customer and a warehouse
login from `demo-logins.local` (git-ignored; copy `demo-logins.example`). The
passwords stay in that file.

![Account with order history](../screenshots/11-account-desktop.png)

### The Monthly learning kit box

**Monthly kit box** tab: six months of projects around one Pico 2 W. Sign in,
choose a parcel locker, start. Every month you get an email "Your kit box is
ready" and pay it in your account (one click). Pause, resume or cancel under
Account.

![Monthly box](../screenshots/09-monthly-box-desktop.png)

![Compare](../screenshots/10-compare-desktop.png)

## As warehouse staff (role "Shop staff")

Sign in with a staff login; **Warehouse** appears in the header (`/staff`):

- **To pack and ship**: paid orders with their items and locker. "Book DPD /
  Omniva shipment" makes a tracking number and marks the order Shipped.
  **This booking is simulated** (no carrier is called).
- **Stock**: every SKU with its shelf bin, low ones first; type a number and
  press + to restock. The low-stock alert for that SKU closes itself.
- A **low-stock email** goes to the warehouse address (`STAFF_EMAIL`) when a SKU
  falls to its threshold, at most once a day per SKU.
- **Price, Cheapest in LT, Margin** per SKU: the price `npm run prices` set,
  the cheapest Lithuanian shop it found, and the margin over the supplier
  cost (green 30%+, amber 15%+, red below; "–" when the cost is unknown).

![Warehouse](../screenshots/12-warehouse-desktop.png)

## In Norbix Cloud (the shop owner)

- **Database → products / variants / bundles / promotions**: the catalogue.
  Change a price, add a product, switch a promotion off: the shop shows it
  within 20 seconds.
- **Database → stock**: the warehouse, one row per SKU.
- **Database → orders**: every order with its status.
- **Emails → Campaigns**: every email the shop sent (sandbox: none leave Norbix).
- **Code → Workflows**: the runs of "Order paid", "Cart reminders"…
