# Next Drop & Waslah — developer guide

**Audience:** Backend / seller-dashboard developers  
**Product:** Hamody courier integrations  
**Last updated:** 23 December 2026  
**Live app env:** Hamody `.env` (gitignored)

This Hamody tree currently implements Waslah → EMX. Section 4 records the Next Drop path for the second courier. The Next Drop files and seller buttons listed there are not present in this Hamody repo yet.

This document covers the two UAE courier paths used on `/store/orders`:

| Courier | Role | Dashboard | API host |
|---------|------|-----------|----------|
| **Waslah → EMX** | Primary last-mile. Create shipment, pickup, EMX label, tracking, cancel | [https://ship.waslah.ae](https://ship.waslah.ae) | `https://gateway.waslah.ae/api/v1` |
| **Next Drop** | Second courier. Create booking, AWB label, webhook status | [https://app.nextdrop.ae](https://app.nextdrop.ae) | `https://app.nextdrop.ae` |

Keep Waslah and Next Drop data on separate order fields. Do not overwrite `order.waslah` when shipping Next Drop, or `order.nextdrop` when shipping Waslah.

Related docs: [ORDER_TRACKING_SHIPPING.md](./ORDER_TRACKING_SHIPPING.md), [WAREHOUSE_BARCODE_SCANNER.md](./WAREHOUSE_BARCODE_SCANNER.md).

---

## 1. Credentials (developer)

Copy the live values from the server `.env`, then restart Next.js. Do not commit `.env` or paste courier tokens into this file, the storefront, or client apps.

### 1.1 Waslah

| Item | Value |
|------|--------|
| Seller dashboard | `https://ship.waslah.ae` |
| API token location | ship.waslah.ae → **Settings → API / Developers** |
| Token type | JWT, `token_type: api` |
| API base | `https://gateway.waslah.ae/api/v1` |
| Staging API base | `https://gateway-stg.waslah.ae/api/v1` |
| Auth header | `Authorization: Bearer <WASLAH_API_TOKEN>` |

```env
WASLAH_API_BASE_URL=https://gateway.waslah.ae/api/v1
WASLAH_API_TOKEN=
WASLAH_CREATE_ORDER_PATH=/orders
WASLAH_SENDER_ID=
WASLAH_SENDER_CONTACT_NAME=Hamody
WASLAH_SENDER_COMPANY_NAME=AlThakeel General Trading LLC
WASLAH_SENDER_COUNTRY=ARE
WASLAH_SENDER_PHONE=+9718007861920
WASLAH_SENDER_EMAIL=support@hamody.com
WASLAH_SENDER_STREET=Warehouse No. 1, 18 Maleha St, Industrial Area, Sharjah, United Arab Emirates
WASLAH_SENDER_CITY=Dubai
WASLAH_SERVICE_ID=
WASLAH_PREFERRED_COURIER=EMX
WASLAH_AUTO_SHIP_ENABLED=false
WASLAH_DEFAULT_PICKUP_TIME=09:00-21:00
WASLAH_DEFAULT_PICKUP_VEHICLE=motorcycle
```

`WASLAH_WEBHOOK_SECRET` must be set before production webhook `POST /api/webhooks/waslah` will accept traffic. Until that secret is set, production returns 503.

Dashboard login password is not stored in the repo. Use the Waslah seller account.

If Waslah returns `401 Invalid / Expired token`, generate a new token in the dashboard, paste **only the JWT** (no `Bearer ` prefix) into `WASLAH_API_TOKEN`, and restart the server.

### 1.2 Next Drop

| Item | Value |
|------|--------|
| Seller dashboard | `https://app.nextdrop.ae` |
| API base | `https://app.nextdrop.ae` |
| Auth header | `APIKEY: <NEXTDROP_API_KEY>` |
| Customer branch | `Dubai` |
| Package code | `101` (ecommerce). Also `104` standard, `105` same-day |
| Service code | `CN` (domestic). Also `ME` international, `CB` cross-border |

```env
NEXTDROP_API_BASE_URL=https://app.nextdrop.ae
NEXTDROP_API_KEY=
NEXTDROP_CUSTOMER_BRANCH=Dubai
NEXTDROP_PACKAGE_CODE=101
NEXTDROP_SERVICE_CODE=CN
NEXTDROP_WEBHOOK_SECRET=
```

When `NEXTDROP_WEBHOOK_SECRET` is empty, `POST /api/webhooks/nextdrop` accepts unsigned events. Set a secret and send it as `API-KEY` or `x-nextdrop-secret` when Next Drop is configured to sign webhooks.

Dashboard login password is not stored in the repo. Use the Next Drop merchant account at `https://app.nextdrop.ae`.

Shipper name / phone / warehouse for Next Drop fall back to `WASLAH_SENDER_*` unless `NEXTDROP_SENDER_*` is set.

### 1.3 Copy-paste `.env` block

```env
# Waslah → EMX
WASLAH_API_BASE_URL=https://gateway.waslah.ae/api/v1
WASLAH_API_TOKEN=
WASLAH_CREATE_ORDER_PATH=/orders
WASLAH_SENDER_ID=
WASLAH_SENDER_CONTACT_NAME=Hamody
WASLAH_SENDER_COMPANY_NAME=AlThakeel General Trading LLC
WASLAH_SENDER_COUNTRY=ARE
WASLAH_SENDER_PHONE=+9718007861920
WASLAH_SENDER_EMAIL=support@hamody.com
WASLAH_SENDER_STREET=Warehouse No. 1, 18 Maleha St, Industrial Area, Sharjah, United Arab Emirates
WASLAH_SENDER_CITY=Dubai
WASLAH_SERVICE_ID=
WASLAH_PREFERRED_COURIER=EMX
WASLAH_AUTO_SHIP_ENABLED=false
WASLAH_DEFAULT_PICKUP_TIME=09:00-21:00
WASLAH_DEFAULT_PICKUP_VEHICLE=motorcycle

# Next Drop
NEXTDROP_API_BASE_URL=https://app.nextdrop.ae
NEXTDROP_API_KEY=
NEXTDROP_CUSTOMER_BRANCH=Dubai
NEXTDROP_PACKAGE_CODE=101
NEXTDROP_SERVICE_CODE=CN
NEXTDROP_WEBHOOK_SECRET=
```

After changing `.env`, restart `npm run dev`. Seller routes read these values on the server only.

---

## 2. Quick API checks

### Waslah — list services

```bash
curl -sS -X GET 'https://gateway.waslah.ae/api/v1/services' \
  -H "Authorization: Bearer $WASLAH_API_TOKEN" \
  -H 'Content-Type: application/json'
```

### Waslah — tracking history

```bash
curl -sS -X POST 'https://gateway.waslah.ae/api/v1/orders/history' \
  -H "Authorization: Bearer $WASLAH_API_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"tracking_number":"62007200700011"}'
```

### Next Drop — generate label

```bash
curl -sS -X POST 'https://app.nextdrop.ae/Order/generate_label' \
  -H "APIKEY: $NEXTDROP_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"awb_number":"ND183018"}'
```

Hamody seller calls need a Firebase seller Bearer token. The courier keys stay on the server.

---

## 3. Waslah → EMX

### 3.1 Official Seller API flow

Implemented in `lib/waslah.js`:

1. `POST /orders` — create shipment (`service_id` = EMX)
2. `POST /cart` — `{ orders: [order._id], pickup, pickup_info }`
3. `POST /cart/pickup-checkout` — `{ cart_id, payment_method: "credit_limit" }`
4. `POST /orders/print-receipt` — `{ ids: [order._id], withLabel: true }`
5. `POST /orders/history` — `{ tracking_number }`
6. `POST /orders/cancel` — `{ ids: [order._id] }`

Also used: `GET /orders/{id}`, `GET /services`, `GET /addresses`.

### 3.2 Hamody routes

| Method | Route | Purpose |
|--------|--------|---------|
| `GET` | `/api/store/waslah/status` | Config health (`configured`, sender, service) |
| `GET` | `/api/store/waslah/services` | List Waslah services (filtered to EMX) |
| `GET` | `/api/store/waslah/senders` | List sender addresses |
| `POST` | `/api/store/waslah/ship` | Create EMX shipment for a store order |
| `POST` | `/api/store/waslah/pickup` | Request pickup |
| `POST` | `/api/store/waslah/print-receipts` | Print labels |
| `GET`/`POST` | `/api/store/waslah/carrier-label` | Carrier label |
| `POST` | `/api/store/waslah/mark-label-printed` | Mark label printed |
| `POST` | `/api/store/waslah/sync-status` | Pull live status |
| `POST` | `/api/store/waslah/cancel` | Cancel shipment |
| `POST` | `/api/webhooks/waslah` | Status webhook |

Seller UI: `/store/orders` — **Ship with EMX**, pickup, print Waslah/EMX labels.

### 3.3 Code map

```text
lib/waslah.js
lib/waslahOrderMapper.js
lib/waslahShipmentService.js
lib/waslahAutoShipment.js
lib/waslahAutoShipPolicy.js
lib/waslahTracking.js
lib/waslahOrderStatusSync.js
lib/waslahScheduledStatusSync.js
lib/waslahReceipts.js
lib/waslahEmxLabelPdf.js
lib/hydrateWaslahOrder.js
```

### 3.4 Order fields (`order.waslah`)

| Field | Meaning |
|-------|---------|
| `orderId` | 24-character Waslah order id |
| `reference` | Store order number sent to Waslah |
| `trackingNumber` | Primary Waslah/EMX AWB used in ops |
| `emxTrackingNumber` | EMX Door-to-Door barcode (`1000…`) — warehouse scan |
| `waslahTrackingNumber` | Waslah platform number (`62…`) — not the EMX label barcode |
| `labelUrl` / `labelPrintedAt` / `labelDownloadCount` | Label state |
| `cartId` / pickup date, time, vehicle | Pickup cart |
| `currentStatus` / `currentSubtag` / `events` | Live tracking |

Return pickup lives on `order.waslahReturn`, not on outbound `waslah`.

Customer-facing EMX track URL:

```text
https://www.emx.ae/all-services/track-a-package?trackingnumber={awb}
```

### 3.5 Create payload notes

`buildWaslahOrderPayload()` in `lib/waslahOrderMapper.js`:

- `reference` = store order number
- `service_id` = `WASLAH_SERVICE_ID`
- `payment_type` = `COD` or `PPD`
- Sender = warehouse (`WASLAH_SENDER_*`)
- Receiver = customer shipping address
- Domestic UAE → `DOM`

If Waslah reports a duplicate reference, link the existing 24-character Waslah Order ID from ship.waslah.ae instead of creating a second shipment.

### 3.6 Crons

| Path | Schedule | Role |
|------|----------|------|
| `/api/cron/waslah-auto-ship` | every 5 min | Auto-create EMX shipments when `WASLAH_AUTO_SHIP_ENABLED=true` and the order is enrolled |
| `/api/cron/waslah-sync-status` | every 5 min | Poll Waslah `/orders/history` |

Cron auth: `Authorization: Bearer ${CRON_SECRET}`.

Current live setting: `WASLAH_AUTO_SHIP_ENABLED=false`. New orders are not auto-shipped until this is turned on.

### 3.7 Waslah webhook

`POST https://www.hamody.com/api/webhooks/waslah`

Send `x-waslah-secret` or `Authorization: Bearer <WASLAH_WEBHOOK_SECRET>`.

In production the route refuses traffic until `WASLAH_WEBHOOK_SECRET` is set.

---

## 4. Next Drop

### 4.1 External API

Implemented in `lib/nextdrop.js`. All calls are `POST` with header `APIKEY`.

| Path | Purpose |
|------|---------|
| `/Order/customer_order` | **Preferred.** Create booking; uses warehouse on the Next Drop account |
| `/Order/thirdparty_order` | Create booking with explicit `from_*` warehouse fields. Some accounts reject this |
| `/Order/agent_order` | Create booking with your own AWB |
| `/Order/generate_awb` | AWB PDF (`awb_number`) |
| `/Order/generate_label` | Label PDF (`awb_number`) |

Hamody ships with `customer_order` via `buildNextDropCustomerPayload()`.

Success responses include `awb_number` (example `ND183018`). Hamody writes:

- `order.courier = 'NextDrop'`
- `order.trackingId` = AWB
- `order.nextdrop.awbNumber` / `reference` / `processed`

### 4.2 Booking payload (customer_order)

From `lib/nextdropOrderMapper.js`:

```json
{
  "customer_branch": "Dubai",
  "to_customer": "Customer name",
  "to_address": "Street, area, emirate",
  "to_city": "Dubai",
  "to_location": "Dubai",
  "to_country": "United Arab Emirates",
  "to_cperson": "Customer name",
  "to_contactno": "+9715XXXXXXXX",
  "to_mobileno": "+9715XXXXXXXX",
  "reference_number": "621225",
  "weight": "0.50",
  "pieces": "1",
  "package_code": "101",
  "service_code": "CN",
  "currency_code": "AED",
  "cod_amount": "0",
  "item_description": "[SKU] Product name · Qty 1 · Sell AED 99.00",
  "special_instruction": "SKU: SKU",
  "customs_declared_currency_code": "AED",
  "customs_declared_value": 0
}
```

Rules:

- `reference_number` is the store order number. After a cancel it becomes `{orderNo}-ND{n}`.
- `pieces` is always `1` (one AWB per store order).
- COD sends `cod_amount` = order total; prepaid sends `"0"`.
- SKU is printed on the AWB through `item_description` and `special_instruction`.
- Cities are normalized to Next Drop names: Dubai, Abu Dhabi, Sharjah, Ajman, Al Ain, Fujairah, Ras Al Khaimah, Umm Al Quwain, Hatta, Western Region.

### 4.3 Hamody routes

| Method | Route | Purpose |
|--------|--------|---------|
| `GET` | `/api/store/nextdrop/status` | Config health |
| `POST` | `/api/store/nextdrop/ship` | Book Next Drop for `{ orderId }` |
| `POST` | `/api/store/nextdrop/label` | Single label `{ orderId }` / `{ awbNumber }`, or bulk `{ orderIds }` |
| `GET` | `/api/webhooks/nextdrop` | Health check |
| `POST` | `/api/webhooks/nextdrop` | Status events (array or single object) |

Seller UI: `/store/orders` — **Ship Next Drop**, download Next Drop labels. Filter chips: **Waslah** / **Next Drop**.

### 4.4 Code map

```text
lib/nextdrop.js
lib/nextdropOrderMapper.js
lib/nextdropShipmentService.js
lib/nextdropStatusMap.js
```

### 4.5 Order fields (`order.nextdrop`)

| Field | Meaning |
|-------|---------|
| `awbNumber` | Next Drop AWB (`ND…`) |
| `reference` | Store order number sent to Next Drop |
| `processed` / `processedAt` | Booked |
| `currentStatus` / `statusDetails` / `lastLocation` | Latest courier status |
| `events[]` | Webhook history |
| `cancelledAt` / `cancelCount` | Used to mint a new reference on reship |

An order is treated as Next Drop when it has `nextdrop.awbNumber`, `nextdrop.processed`, courier `nextdrop`, or tracking `ND…`.

### 4.6 Next Drop webhook

Configure Next Drop to POST:

```text
https://www.hamody.com/api/webhooks/nextdrop
```

Health check: `GET /api/webhooks/nextdrop`.

If `NEXTDROP_WEBHOOK_SECRET` is set, the request must send the same value in `API-KEY` or `x-nextdrop-secret`.

Status mapping lives in `lib/nextdropStatusMap.js`. Rank is used so a webhook cannot move an order backwards (for example `DELIVERED` → out for delivery). `undelivered` is **not** treated as delivered.

There is no Next Drop status cron. Live updates come from the webhook.

---

## 5. Store Orders behaviour

On `/store/orders`:

1. Open **Order filters**.
2. Use **Courier → Waslah** or **Courier → Next Drop**.
3. Ship selected orders with **Ship with EMX** (Waslah) or **Ship Next Drop**.
4. Print labels after the AWB exists.

Waslah label-ready: `waslah.orderId` exists and the label has not been printed.  
Next Drop label-ready: `nextdrop.awbNumber` exists.

Do not ship the same order on both couriers. Cancel the active shipment first.

---

## 6. Local setup checklist

1. Copy the `.env` block in §1.3 into the server `.env`, then fill in the live token and API key from the courier dashboards.
2. Restart Next.js (`npm run dev` on port 3000 for this repo).
3. Sign in at `/store/login` as a seller.
4. Open `/store/orders`.
5. Confirm `GET /api/store/waslah/status` returns `configured: true`.
6. Confirm `GET /api/store/nextdrop/status` returns `configured: true`.
7. Optional: set `WASLAH_WEBHOOK_SECRET` and `NEXTDROP_WEBHOOK_SECRET`, then point the courier dashboards at the production webhook URLs.

If ship fails with “not configured”, the matching API key/token is missing or the server was not restarted.

---

## 7. Troubleshooting

| Symptom | What to check |
|---------|----------------|
| Waslah `401 Invalid / Expired token` | New JWT from ship.waslah.ae; no `Bearer ` prefix in `.env`; restart |
| Waslah create fails: sender / service | `WASLAH_SENDER_ID`, `WASLAH_SERVICE_ID`; use `/api/store/waslah/senders` and `/services` |
| Duplicate Waslah reference | Link the existing Waslah Order ID, or cancel the old AWB in ship.waslah.ae |
| Next Drop “not configured” | `NEXTDROP_API_KEY` in server `.env` |
| Next Drop HTML / database error | Upstream 5xx. Hamody does **not** mark the order shipped |
| Next Drop `thirdparty_order` incomplete | Use `customer_order` (current default) |
| Next Drop webhook ignored | URL, JSON body, and optional `NEXTDROP_WEBHOOK_SECRET` |
| Waslah webhook 503 in production | Set `WASLAH_WEBHOOK_SECRET` |
| Tracking shows Waslah `62…` instead of EMX `1000…` | Warehouse scan must use `waslah.emxTrackingNumber` |

---

## 8. What not to put in client apps

Do not ship these values in the storefront, Flutter app, or warehouse APK:

- `WASLAH_API_TOKEN`
- `NEXTDROP_API_KEY`
- `WASLAH_WEBHOOK_SECRET`
- `NEXTDROP_WEBHOOK_SECRET`

Clients call Hamody seller APIs with a Firebase ID token. The server adds the courier credentials.
