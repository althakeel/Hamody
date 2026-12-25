# Hamody courier integration — Next Drop and Waslah

**Who this is for:** Store owner, staff, operations, warehouse, and anyone who ships Hamody orders  
**Company:** Hamody  
**Date:** 24 December 2026  
**Seller orders:** `https://www.hamody.com/store/orders`  
**Customer track page:** `https://www.hamody.com/track-order`  
**Language:** This document is English. The seller dashboard is English only, left to right.

This is the full company process for the two courier paths used on live UAE delivery:

1. **Waslah** — seller gateway that books **EMX**. This is the primary live path, with pickup, labels, tracking pull, webhooks, auto-ship, and return pickup.
2. **Next Drop** — UAE courier at `app.nextdrop.ae`. Staff book from Orders, print the Next Drop label, and status arrives by webhook.

Keep API keys, tokens, and webhook secrets on the server only. Do not put them in the app, the website, or this document.

Related: [ORDER_TRACKING_SHIPPING.md](./ORDER_TRACKING_SHIPPING.md), [WAREHOUSE_APP.md](./WAREHOUSE_APP.md), [WAREHOUSE_BARCODE_SCANNER.md](./WAREHOUSE_BARCODE_SCANNER.md), [STORE_DASHBOARD_USER_GUIDE.md](./STORE_DASHBOARD_USER_GUIDE.md).

---

## 1. What each courier company does

| | Waslah → EMX | Next Drop |
|---|---|---|
| Company role | Waslah is the booking platform. EMX is the last-mile courier | Next Drop is the courier |
| Who Hamody calls | `https://gateway.waslah.ae/api/v1` | `https://app.nextdrop.ae` |
| Create shipment | Yes | Yes |
| Pickup request | Yes | No separate pickup API. Status text can still say pickup requested |
| Label PDF | Yes. Warehouse uses the EMX label | Yes |
| Live tracking pull | Yes. History API, cron, and webhook | Webhook only. No pull API and no Next Drop cron |
| Cancel on the courier | Yes | No cancel API. Reship leaves the old AWB on Next Drop |
| Return / reverse pickup | Yes. Stored on `waslahReturn` | RTO comes from status text only |
| Auto-ship | Optional. Off unless enabled | Dashboard only |
| Order `courier` value | `EMX` (or Waslah while linking) | `NextDrop` |

Staff choose the courier on **Orders**. When more than one courier is configured, the dashboard asks **Waslah / Next Drop**.

An order already booked on one path is not sent to the other until that booking is cancelled or unlinked, where the courier allows it.

---

## 2. Setup

### 2.1 Waslah

1. Open [ship.waslah.ae](https://ship.waslah.ae).
2. Copy the API token from Settings → API / Developers.
3. Copy the sender address id and the EMX service id.
4. Put these names on the server. Values stay in env, never in git:

```text
WASLAH_API_BASE_URL=https://gateway.waslah.ae/api/v1
WASLAH_API_TOKEN=
WASLAH_SENDER_ID=
WASLAH_SERVICE_ID=
WASLAH_PREFERRED_COURIER=EMX
WASLAH_AUTO_SHIP_ENABLED=false
WASLAH_WEBHOOK_SECRET=
WASLAH_SENDER_CONTACT_NAME=
WASLAH_SENDER_COMPANY_NAME=
WASLAH_SENDER_PHONE=
WASLAH_SENDER_EMAIL=
WASLAH_SENDER_STREET=
WASLAH_SENDER_CITY=
WASLAH_SENDER_COUNTRY=ARE
```

Staging host, when Waslah gives one: `https://gateway-stg.waslah.ae/api/v1`.

Webhook URL to give Waslah:

```text
https://www.hamody.com/api/webhooks/waslah
```

Waslah sends `x-waslah-secret` or `Authorization: Bearer` with `WASLAH_WEBHOOK_SECRET`.

Seller check: `GET /api/store/waslah/status` returns whether token, sender, and service are set. It does not return the token.

Sender and service lists: `GET /api/store/waslah/senders`, `GET /api/store/waslah/services`.

### 2.2 Next Drop

1. Open the Next Drop account at `https://app.nextdrop.ae`.
2. Copy the API key.
3. Confirm the warehouse / customer branch on that account. Live booking uses `customer_order`, so the shipper is the warehouse on the Next Drop account.
4. Put these names on the server:

```text
NEXTDROP_API_BASE_URL=https://app.nextdrop.ae
NEXTDROP_API_KEY=
NEXTDROP_CUSTOMER_BRANCH=Dubai
NEXTDROP_PACKAGE_CODE=101
NEXTDROP_SERVICE_CODE=CN
NEXTDROP_WEBHOOK_SECRET=
```

Package codes: `101` ecommerce (default), `104` standard, `105` same-day.  
Service codes: `CN` domestic (default), `ME` international, `CB` cross-border.

Webhook URL to give Next Drop:

```text
https://www.hamody.com/api/webhooks/nextdrop
```

Health check: `GET /api/webhooks/nextdrop`.  
If `NEXTDROP_WEBHOOK_SECRET` is set, Next Drop must send the same value in `API-KEY` or `x-nextdrop-secret`.

Seller check: `GET /api/store/nextdrop/status`.

Restart the server after env changes.

---

## 3. Waslah process, start to finish

Waslah official flow:

1. Create the shipment.
2. Add it to the pickup cart.
3. Confirm pickup checkout.
4. Print the receipt / label.
5. Track with order history.
6. Cancel when needed.

Hamody dashboard ship **creates** the shipment first. Pickup is a separate step unless staff ask to include it. Default ship uses `skipPickup: true`.

### Step 1. Order is ready

The order needs a full delivery address and customer phone. COD and prepaid both ship. COD sends the order total as the collect amount. Prepaid sends collect amount `0`.

Customer pickup orders are not sent to Waslah.

### Step 2. Staff ship, or auto-ship runs

**Manual**

Open `/store/orders`. Open the order or select orders. Choose **Waslah**.

- One order: `POST /api/store/waslah/ship` with `{ "orderId" }`
- Up to 25 orders: `{ "orderIds": [ ... ] }`

Hamody then:

1. Builds the Waslah payload from the order and warehouse sender.
2. Calls Waslah `POST /orders`.
3. Saves Waslah order id, reference, and tracking numbers on the Hamody order.
4. Sets `courier` to EMX when the EMX number is known.

If Waslah already has that reference, staff can link the existing Waslah order instead of creating a second booking.

**Auto-ship**

Auto-ship runs only when `WASLAH_AUTO_SHIP_ENABLED` is on. Only **new** orders created while it is on are enrolled. Old orders are not swept.

A new order is ready when:

- It is enrolled
- Stock is reserved
- Status is `ORDER_PLACED` or `PROCESSING`
- The address is complete
- There is no AWB yet
- COD is ready at create; prepaid is ready after payment is verified

Then Inngest / cron calls the same Waslah ship path. Cron: `/api/cron/waslah-auto-ship` every 5 minutes.

### Step 3. Pickup

After the AWB exists, staff request pickup:

`POST /api/store/waslah/pickup`

Waslah calls:

- `POST /cart`
- `POST /cart/pickup-checkout` with `payment_method: credit_limit`

Staff pick date, time window, and vehicle. Defaults come from Waslah pickup settings.

Today’s pickup list: `/store/todays-pickup`.  
If pickup was requested and the parcel is still not picked up after 24 hours, the overdue pickup alert can email staff.

### Step 4. Print the EMX label

Warehouse prints the **EMX** label, not the Waslah receipt page.

- One or more orders: `GET` or `POST /api/store/waslah/carrier-label`
- Bulk print: `POST /api/store/waslah/print-receipts`

Hamody asks Waslah `POST /orders/print-receipt`, then keeps the EMX pages. After a label download, a packed order can move to **Waiting for pickup**.

Two numbers can appear:

| Number | Looks like | Use |
|---|---|---|
| EMX AWB | `1000…` | Customer tracking, warehouse scan, printed label |
| Waslah platform number | `62…` | Internal Waslah id. Not the warehouse barcode |

Warehouse scanner detail: [WAREHOUSE_BARCODE_SCANNER.md](./WAREHOUSE_BARCODE_SCANNER.md).

### Step 5. Tracking and order status

Status reaches Hamody in three ways:

1. Waslah webhook `POST /api/webhooks/waslah`
2. Staff refresh `POST /api/store/waslah/sync-status`
3. Cron `/api/cron/waslah-sync-status` every 5 minutes, which calls Waslah `POST /orders/history`

Customer page `/track-order` can look up phone, email, AWB, or order number. Live Waslah/EMX events are loaded when tracking is opened.

Typical mapping:

| Waslah / EMX | Hamody order status |
|---|---|
| New shipment / label generated | `PROCESSING` |
| Pickup requested | `PICKUP_REQUESTED` |
| Picked up | `PICKED_UP` |
| In transit / hub | `SHIPPED` |
| Out for delivery | `OUT_FOR_DELIVERY` |
| Delivered | `DELIVERED` |
| Return to shipper | `RTO` |
| Customer return | `RETURN` |

A courier **Cancelled** event does **not** cancel the Hamody order. The AWB is cancelled. Staff still handle refund or reship on the order.

Status does not move backward from Delivered, except Delivered can move to Return.

### Step 6. Cancel and reship

`POST /api/store/waslah/cancel`

Waslah `POST /orders/cancel` is called. The Hamody order stays. Staff can ship again. A reship uses a new reference so Waslah does not reject a duplicate.

### Step 7. Return pickup

When a return is approved, Hamody can book a Waslah reverse pickup on the **original** order. That booking is stored on `waslahReturn`. The outbound Waslah booking is left as it was.

On a reverse pickup, the customer is the sender and the warehouse is the receiver.

---

## 4. Next Drop process, start to finish

Next Drop live path in Hamody:

1. Create booking with `POST /Order/customer_order`
2. Print label with `POST /Order/generate_label`
3. Receive status on `POST /api/webhooks/nextdrop`

There is no Next Drop auto-ship, no Next Drop pickup API, and no Next Drop status-pull cron.

### Step 1. Order is ready

The order needs a delivery address and customer phone. Status must not be cancelled, refunded, trash, or deleted. The order must not already have a Waslah order id or an EMX AWB.

### Step 2. Staff ship

Open `/store/orders`. Choose **Next Drop**.

`POST /api/store/nextdrop/ship` with `{ "orderId" }`

Hamody sends Next Drop:

- Customer branch
- Customer name, address, city, area, phone
- Store order number as `reference_number`
- Weight, **1 piece** (one AWB per order)
- Package code and service code
- COD amount = order total, or `0` when prepaid
- Item description with SKU, name, qty
- Special instruction with SKU and order notes

Next Drop returns the AWB. Hamody saves:

- `courier`: `NextDrop`
- `trackingId`: Next Drop AWB
- `nextdrop.awbNumber`, `nextdrop.reference`, events, status
- Order status `SHIPPED` if it was `ORDER_PLACED` or `PROCESSING`

Bulk ship sends selected orders one by one, up to 500.

### Step 3. Print the Next Drop label

`POST /api/store/nextdrop/label`

- One order: `{ "orderId" }` or `{ "awbNumber" }`
- Bulk: `{ "orderIds": [ ... ] }`, up to 40, merged into one PDF

Orders with a Next Drop AWB show in the Next Drop label-ready list.

### Step 4. Manifest

Staff can export a Next Drop manifest Excel for orders sent today, the last 4 hours, or the current selection. File name: `nextdrop-manifest-…xlsx`. Conditions: [ORDER_PAGE_MANIFEST.md](./ORDER_PAGE_MANIFEST.md).

### Step 5. Tracking and order status

Next Drop pushes status events to:

```text
POST https://www.hamody.com/api/webhooks/nextdrop
```

The body is one event or an array of events. Hamody matches `awb_number`, booking number, or `reference_number`, stores the event, and may update order status.

There is no Next Drop history pull. Refresh on the track page re-reads what the webhook already saved.

Typical mapping:

| Next Drop text | Hamody order status |
|---|---|
| Pickup requested / awaiting pickup | `PICKUP_REQUESTED` |
| Picked up / in transit / hub / AWB created | `SHIPPED` |
| Out for delivery / with driver | `OUT_FOR_DELIVERY` |
| Delivered | `DELIVERED` |
| Undelivered / refused / no response | `UNDELIVERED` |
| Return to shipper / RTO | `RTO` |
| True cancel | `CANCELLED` |

Customer `/track-order` finds the Next Drop AWB and shows the saved event list.

### Step 6. Reship

Next Drop has no cancel call in this integration. **Reship Next Drop** creates a **new** AWB. The old AWB stays on Next Drop. The new reference is `{orderNo}-ND{n}`. The new label includes SKU.

Staff should tell Next Drop if the old AWB must be stopped on their side.

---

## 5. How staff choose and work an order

On `/store/orders`:

1. Confirm the address and phone.
2. Pack if the warehouse process requires pack first.
3. Choose Waslah or Next Drop.
4. Wait for the AWB.
5. Print the matching label: EMX label for Waslah, Next Drop label for Next Drop.
6. For Waslah, request pickup.
7. Hand the parcel to the courier.
8. Watch status on the order. Customer tracking uses the same AWB.

Do not print an EMX label for a Next Drop order, or a Next Drop label for an EMX order.

Processed orders show the Waslah or Next Drop logo in the Tracking column. Order filters include **Courier → Waslah** and **Courier → Next Drop**.

App orders still ship the same way. The courier process does not change because the order came from Android or iOS.

---

## 6. APIs Hamody uses

### 6.1 Waslah company APIs

Auth: `Authorization: Bearer {WASLAH_API_TOKEN}`

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/orders` | Create shipment |
| `POST` | `/cart` | Add to pickup cart |
| `POST` | `/cart/pickup-checkout` | Confirm pickup |
| `POST` | `/orders/print-receipt` | Label / receipt PDF |
| `POST` | `/orders/history` | Tracking events |
| `POST` | `/orders/cancel` | Cancel shipment |
| `GET` | `/orders/{id}` | Fetch Waslah order / recover AWB |

### 6.2 Next Drop company APIs

Auth: header `APIKEY: {NEXTDROP_API_KEY}`

| Method | Path | Purpose | Used live? |
|---|---|---|---|
| `POST` | `/Order/customer_order` | Create booking, Next Drop assigns AWB | Yes |
| `POST` | `/Order/generate_label` | Label PDF | Yes |
| `POST` | `/Order/thirdparty_order` | Booking with shipper fields | Not used on the live path |
| `POST` | `/Order/agent_order` | Merchant AWB | Not used on the live path |
| `POST` | `/Order/generate_awb` | AWB PDF | Not used on the live path |

### 6.3 Hamody seller APIs

Seller calls need the seller Firebase token.

**Waslah**

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/store/waslah/status` | Config check |
| `GET` | `/api/store/waslah/senders` | Sender addresses |
| `GET` | `/api/store/waslah/services` | Services |
| `POST` | `/api/store/waslah/ship` | Create / link shipment |
| `POST` | `/api/store/waslah/pickup` | Request pickup |
| `POST` | `/api/store/waslah/cancel` | Cancel AWB |
| `POST` | `/api/store/waslah/sync-status` | Pull live status |
| `GET`/`POST` | `/api/store/waslah/carrier-label` | EMX label PDF |
| `POST` | `/api/store/waslah/print-receipts` | Bulk EMX labels |
| `POST` | `/api/store/waslah/mark-label-printed` | Label download record |

**Next Drop**

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/store/nextdrop/status` | Config check |
| `POST` | `/api/store/nextdrop/ship` | Create Next Drop AWB |
| `POST` | `/api/store/nextdrop/label` | Next Drop label PDF |

**Shared**

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/track-order` | Customer tracking |
| `POST` | `/api/webhooks/waslah` | Waslah status |
| `POST` | `/api/webhooks/nextdrop` | Next Drop status |
| `GET` | `/api/cron/waslah-auto-ship` | Waslah auto-ship recovery |
| `GET` | `/api/cron/waslah-sync-status` | Waslah status poll |

Cron calls need the cron secret. They are not for the app or the public website.

---

## 7. What is stored on the order

**Waslah outbound:** `waslah.orderId`, `waslah.reference`, `waslah.trackingNumber`, `waslah.emxTrackingNumber`, `waslah.waslahTrackingNumber`, `waslah.labelUrl`, pickup fields, status, events, cancel fields, auto-ship fields.

**Waslah return:** `waslahReturn.trackingNumber`, `waslahReturn.orderId`, `waslahReturn.reference`, label and pickup fields.

**Next Drop:** `nextdrop.awbNumber`, `nextdrop.reference`, `nextdrop.currentStatus`, `nextdrop.statusDetails`, `nextdrop.lastLocation`, `nextdrop.events`, `nextdrop.processed`.

**Shared:** `courier`, `trackingId`, `trackingUrl`, `status`.

---

## 8. Customer tracking

Page: `/track-order`  
API: `GET /api/track-order?phone=&email=&awb=&orderId=`

- Waslah / EMX: customer sees the EMX AWB when it is known. Live history can be pulled from Waslah.
- Next Drop: customer sees the Next Drop AWB and the events saved from the webhook.

---

## 9. Company checklist

**Waslah**

- Token, sender id, and EMX service id are on the server.
- Webhook URL and secret are set in Waslah.
- Staff ship, then print the EMX `1000…` label, then request pickup.
- Auto-ship stays off unless the company turns it on.
- Cancel AWB on Waslah when a booking must stop. Then reship if needed.
- Returns use Waslah reverse pickup on the original order.

**Next Drop**

- API key and customer branch are on the server.
- Webhook URL is set in Next Drop. Secret is set if the company uses one.
- Staff ship from Orders, then print the Next Drop label.
- Status depends on the webhook. If status is stale, check that Next Drop is posting to `/api/webhooks/nextdrop`.
- Reship creates a new AWB. The old AWB is not cancelled by Hamody.

**Both**

- One order uses one courier booking at a time.
- Warehouse scans the label that belongs to that courier.
- Secrets stay on the server.

---

## 10. Related documents

| Document | Use it for |
|---|---|
| [ORDER_PAGE_MANIFEST.md](./ORDER_PAGE_MANIFEST.md) | Orders page Excel manifests and export conditions |
| [ORDER_TRACKING_SHIPPING.md](./ORDER_TRACKING_SHIPPING.md) | All couriers, including EMX direct, C3Xpress, Delhivery |
| [WAREHOUSE_BARCODE_SCANNER.md](./WAREHOUSE_BARCODE_SCANNER.md) | EMX `1000…` warehouse scan |
| [STORE_DASHBOARD_USER_GUIDE.md](./STORE_DASHBOARD_USER_GUIDE.md) | Orders page and seller tools |
| [ORDER_DETAILS.md](./ORDER_DETAILS.md) | Order fields and statuses |
