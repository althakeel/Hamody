# Hamody warehouse app

**Who this is for:** Warehouse app builders, warehouse staff, operations, and the store owner  
**Company:** Hamody  
**Date:** 24 December 2026  
**Base URL:** `https://www.hamody.com`  
**Seller orders:** `https://www.hamody.com/store/orders`  
**Language:** English. The seller dashboard is English only, left to right.

This is the full process for the **warehouse app**: sign-in, order list, barcode scan, packing, courier tracking, return collect, and stock add.

The warehouse app is a staff tool. It is not the customer shopper app, and it is not the customer photo scanner.

Keep the warehouse key, Firebase tokens, and courier secrets on the server or the warehouse device. Do not put them in the customer app or in this document.

Related: [WAREHOUSE_BARCODE_SCANNER.md](./WAREHOUSE_BARCODE_SCANNER.md), [NEXTDROP_WASLAH.md](./NEXTDROP_WASLAH.md), [ORDER_PAGE_MANIFEST.md](./ORDER_PAGE_MANIFEST.md), [ORDER_TRACKING_SHIPPING.md](./ORDER_TRACKING_SHIPPING.md).

---

## 1. What the warehouse app does

| Job | What staff do | What Hamody saves |
|---|---|---|
| Order list | Open today’s warehouse queue | Nothing. Read only |
| Scan | Scan the courier label or type the order number | Nothing on lookup. Optional live Waslah refresh |
| Pack | Confirm the parcel is packed | `warehousePacking.packed = true`, status `WAITING_FOR_PICKUP`, customer email |
| Tracking | Refresh EMX / Waslah status | `waslah` status, events, location |
| Return collect | Scan the returning parcel | `warehouseReturn.collected = true`, status `RETURNED` or `RTO`, stock restock once |
| Inventory | Search SKU or name, add stock | Product or variant stock increases |

The warehouse app does **not** create Waslah or Next Drop shipments. Staff book couriers on the seller Orders page. The warehouse app then scans, packs, and receives returns.

---

## 2. Two different scanners

| Scanner | Who uses it | What is scanned | Result |
|---|---|---|---|
| Warehouse barcode scanner | Warehouse staff | EMX label barcode, Next Drop AWB, order number, return code | Open the order, then pack or collect |
| Shopper photo scanner | Customer app | Product photo | AI product search |

The warehouse app reads a barcode string. It does not send a photo to Gemini or ChatGPT.

---

## 3. Sign-in and auth

Warehouse APIs accept one of these:

| Method | Header | When to use |
|---|---|---|
| Warehouse device key | `x-warehouse-key: <key>` | Dedicated warehouse phone |
| Seller Firebase login | `Authorization: Bearer <Firebase ID token>` | Staff signed in with a store account |

Device key needs both server values: `WAREHOUSE_SCANNER_API_KEY` and `WAREHOUSE_STORE_ID`.

Seller login uses the same Firebase account as `/store`. Google sign-in on the warehouse app often has no Mongo user row yet, so Hamody also matches the Firebase email to the store team account.

If neither method works, the API returns `401` with:

```json
{
  "error": "Unauthorized",
  "hint": "Send x-warehouse-key or Authorization: Bearer <Firebase ID token>"
}
```

Who is recorded on pack and return collect:

| Auth | Actor saved |
|---|---|
| Device key | `warehouse-app` / `Warehouse app` |
| Seller login | Firebase uid, name, and email |

**Pack is different.** `POST /api/store/orders/pack` accepts only the seller Firebase Bearer token. The warehouse device key cannot pack.

**Inventory is different.** `GET` and `PATCH /api/warehouse/inventory` accept only the warehouse device key. A seller Bearer token is not enough.

---

## 4. Daily warehouse flow

```text
Orders page books Waslah/EMX or Next Drop
        ↓
Print the courier label
        ↓
Warehouse app scans the label
        ↓
Staff check items, SKU, and quantity
        ↓
Pack → Waiting for pickup
        ↓
Courier collects the parcel
        ↓
If the parcel comes back: return scan → collect → restock
```

Packing list for the warehouse is the Orders page manifest. See [ORDER_PAGE_MANIFEST.md](./ORDER_PAGE_MANIFEST.md).

---

## 5. What staff should scan

### EMX label, Waslah path

Scan the **EMX Door-to-Door barcode**.

| Item | Value |
|---|---|
| Shape | Digits starting with `1000` |
| Example | `1000045344337` |
| Saved on the order | `waslah.emxTrackingNumber` |
| Customer track URL | `https://www.emx.ae/all-services/track-a-package?trackingnumber={awb}` |

The Waslah platform number starts with `62`. Lookup may still find the order, but that number is not the warehouse barcode.

### Next Drop label

Scan the Next Drop AWB printed on the Next Drop label. Hamody looks up `nextdrop.awbNumber` and `nextdrop.reference`.

The warehouse order payload is still built for EMX fields. After a Next Drop scan, the app should also keep the scanned AWB and the order number on screen. `trackingNumber` and `emxTrackingNumber` stay empty unless the order also has an EMX `1000…` number.

### Other values lookup accepts

| Value | Example |
|---|---|
| Order number | `618752` |
| Waslah reference | `S1920-618752` |
| Mongo order id | 24-character id |
| Return case | `RET-1920-123` |
| Return pickup reference | `618957-RP` |
| Return pickup AWB | another `1000…` on `waslahReturn.trackingNumber` |
| Pasted EMX track URL | URL with `trackingnumber=1000…` |

Hamody cleans the raw scan before lookup: spaces, leading zeros, GS1 `00` / `01`, embedded `1000…`, and track URLs. Code: `normalizeWarehouseScanCandidates()` in `lib/orderTrackingLookup.js`.

---

## 6. APIs the warehouse app calls

All routes below use base URL `https://www.hamody.com`.

### 6.1 Order list

```http
GET /api/warehouse/orders?page=1&limit=50&q=&status=&fromDate=&toDate=&shipment=&live=true
```

| Query | Meaning |
|---|---|
| `page` | Page number, starts at 1 |
| `limit` | Page size, max 100 |
| `status` | Comma list. Omit for every status |
| `fromDate` / `toDate` | Created date, Dubai day, `YYYY-MM-DD` |
| `q` | Order number, AWB, name, phone, city |
| `shipment=waslah` | Only orders already created in Waslah |
| `live=true` | Refresh Waslah status for up to 20 orders on this page |

The list hides return-pickup clone orders and trash.

Success:

```json
{
  "success": true,
  "mode": "orders",
  "page": 1,
  "limit": 50,
  "total": 120,
  "totalPages": 3,
  "orders": []
}
```

### 6.2 Scan lookup

```http
GET  /api/warehouse/tracking?q=1000045344337&live=true
POST /api/warehouse/tracking
Content-Type: application/json

{ "q": "1000045344337", "live": true }
```

POST lookup defaults `live` to true. GET lookup refreshes only when `live=true`.

Live refresh calls Waslah status sync. It does not pull Next Drop status. Next Drop status arrives by webhook.

Not found: `404` `{ "error": "Order not found", "q": "…" }`.

If `q` is omitted, `GET /api/warehouse/tracking` returns the warehouse queue:

Default statuses: `WAITING_FOR_PICKUP`, `PICKUP_REQUESTED`, `PROCESSING`, `ORDER_PLACED`, `SHIPPED`.

| Query | Meaning |
|---|---|
| `packed=true` or `false` | Packed flag |
| `pickup=requested` | Pickup already requested |
| `pickup=pending` | Waslah order exists and pickup is not requested |
| `limit` | Max 100 |

### 6.3 One order by Mongo id

```http
GET  /api/warehouse/tracking/{orderId}?live=true
POST /api/warehouse/tracking/{orderId}
```

POST forces a Waslah live refresh for that order.

### 6.4 Pack

```http
POST /api/store/orders/pack
Authorization: Bearer <Firebase seller token>
Content-Type: application/json

{
  "q": "1000045344337",
  "notes": "",
  "force": false,
  "resendEmail": false
}
```

Or send `{ "orderId": "<mongo id>" }`.

Pack does this:

1. Find the order by scan or id.
2. Refuse cancelled, delivered, returned, RTO, and return-request statuses.
3. Set `warehousePacking.packed = true` with who and when.
4. Set order status to `WAITING_FOR_PICKUP`.
5. Email the customer that the order is packed and waiting for pickup.
6. Write the communication log.

If the order is already packed and `force` is false, Hamody does not pack again. It can still send the packed email when the email was never sent, or when `resendEmail` is true.

### 6.5 Return scan

Preview:

```http
GET /api/warehouse/returns/scan?q=1000045344337
POST /api/warehouse/returns/scan

{ "q": "1000045344337", "action": "lookup" }
```

Collect:

```http
POST /api/warehouse/returns/scan

{
  "q": "1000045344337",
  "action": "collect",
  "type": "RETURNED",
  "restock": true,
  "notes": "",
  "itemIndexes": [0]
}
```

`action: collect`, `action: confirm`, or `confirm: true` all collect.

Legacy collect:

```http
POST /api/warehouse/returns/collect
```

Collect sets `warehouseReturn.collected`, changes status to `RETURNED` or `RTO`, and restocks once unless `restock` is false. Cancelled orders cannot be collected.

`matchedTrackingKind` is `outbound` or `return`, depending on which AWB was scanned.

If `type` is omitted:

- Customer return after delivery becomes `RETURNED`.
- Undelivered parcel back to the warehouse becomes `RTO`.

### 6.6 Inventory

```http
GET /api/warehouse/inventory?q=SKU123&limit=12
x-warehouse-key: <key>
```

Empty `q` returns `{ "suggestions": [] }`. Exact SKU match is returned first. Otherwise name or SKU search, max 12 by default.

Add stock:

```http
PATCH /api/warehouse/inventory
x-warehouse-key: <key>
Content-Type: application/json

{ "productId": "<mongo id>", "stockToAdd": 4 }
```

Variant product:

```json
{
  "productId": "<mongo id>",
  "variants": [
    { "index": 0, "stockToAdd": 2 }
  ]
}
```

Stock add must be greater than 0. A variant product cannot use top-level `stockToAdd`. Hamody writes inventory history as `warehouse-scanner` and queues the Google Sheet stock sync.

---

## 7. Order card the app should show

From the `order` object:

| Screen block | Fields |
|---|---|
| Header | `shortOrderNumber`, `status`, `courier` |
| EMX barcode | `emxTrackingNumber`, `trackingNumber`, `trackingUrl` |
| Waslah | `waslahTrackingNumber`, `waslah.reference`, `waslah.liveStatus`, `waslah.events` |
| Label | `labelReady`, `labelUrl`, `labelPrintedAt`, `labelDownloadCount` |
| Pickup | `pickup.requested`, `pickup.date`, `pickup.time`, `pickup.vehicle` |
| Packing | `warehousePacking.packed`, `packedAt`, `packedByName` |
| Customer | `customer.name`, `customer.phone`, `customer.email`, `shippingAddress` |
| Lines | `items[]`: `itemIndex`, `productId`, `name`, `quantity`, `sku`, `image`, `variantOptions` |
| Return | `returnCollected`, `returnPickup` |
| Money | `paymentMethod`, `total`, `currency` |

Example lookup success:

```json
{
  "success": true,
  "mode": "lookup",
  "q": "1000045344337",
  "liveSync": { "changed": true, "skipped": false, "error": null },
  "order": {
    "orderId": "…",
    "shortOrderNumber": "618752",
    "status": "WAITING_FOR_PICKUP",
    "courier": "EMX",
    "emxTrackingNumber": "1000045344337",
    "warehousePacking": { "packed": true },
    "items": [
      {
        "itemIndex": 0,
        "name": "Product name",
        "quantity": 1,
        "sku": "SKU123",
        "image": "https://…"
      }
    ]
  }
}
```

Product thumbnails are loaded even when the order line only stored a product id. Image URLs are absolute `https` links the app can show directly.

---

## 8. Status changes

| Action | Status | Extra |
|---|---|---|
| Scan lookup | Unchanged | Optional Waslah live refresh |
| Pack | `WAITING_FOR_PICKUP` | Packed flag and customer email |
| Return collect | `RETURNED` or `RTO` | Return collected and restock once |

Pack is blocked when status is `CANCELLED`, `DELIVERED`, `RETURNED`, `RETURN`, `RTO`, `RETURN_INITIATED`, `RETURN_APPROVED`, or `RETURN_REQUESTED`.

---

## 9. Suggested app screens

1. **Sign in** — seller Firebase login, or a warehouse phone already holding the device key.
2. **Orders** — `GET /api/warehouse/orders`, search, date, and status filters.
3. **Scan** — camera or barcode gun, then `POST /api/warehouse/tracking`.
4. **Order** — items, customer, AWB, packing, pickup, and live courier status.
5. **Pack** — confirm, then `POST /api/store/orders/pack` with the seller token.
6. **Returns** — preview with `/api/warehouse/returns/scan` lookup, then collect.
7. **Stock** — SKU search and add stock with the warehouse key.

After a successful pack, show **Packed** and **Waiting for pickup**. After a successful collect, show **Return collected** and the returned product list.

---

## 10. Errors the app should show

| HTTP | Meaning | App action |
|---|---|---|
| 401 | Missing or wrong warehouse key or seller token | Ask staff to sign in again |
| 400 | Missing scan, bad date, or stock quantity | Show the `error` text |
| 404 | Scan did not match an order in this store | Ask staff to rescan the courier label |
| 409 or 400 on pack / collect | Status does not allow the action, or already done | Show the current status |

A 404 after a clean `1000…` scan usually means the EMX AWB was never saved on the order, or the warehouse store id does not match the order store.

---

## 11. What the warehouse app must not do

- Do not book Waslah, EMX, or Next Drop from the warehouse app. Booking stays on `/store/orders`.
- Do not treat the Waslah `62…` number as the EMX label barcode.
- Do not use the customer photo scanner APIs.
- Do not pack with only the warehouse device key.
- Do not add stock with only a seller Bearer token.
- Do not put `WAREHOUSE_SCANNER_API_KEY` in the customer app.

---

## 12. Code map

| Area | Path |
|---|---|
| Auth | `lib/warehouseAuth.js` |
| Scan cleanup and order find | `lib/orderTrackingLookup.js` |
| Warehouse order payload | `lib/warehouseTracking.js` |
| Order list | `app/api/warehouse/orders/route.js` |
| Scan and tracking | `app/api/warehouse/tracking/route.js` |
| One order | `app/api/warehouse/tracking/[orderId]/route.js` |
| Pack | `lib/warehouseOrderPacking.js`, `app/api/store/orders/pack/route.js` |
| Return scan | `lib/warehouseReturnScan.js`, `app/api/warehouse/returns/scan/route.js` |
| Return collect, legacy | `app/api/warehouse/returns/collect/route.js` |
| Inventory | `app/api/warehouse/inventory/route.js` |
| Order fields | `models/Order.js` → `waslah`, `nextdrop`, `warehousePacking`, `warehouseReturn` |

---

## 13. Quick answers

**What should warehouse staff scan first?**  
The courier label barcode: EMX `1000…` on the Waslah path, or the Next Drop AWB on the Next Drop path.

**Does a scan change the order?**  
No. Lookup only opens the order. Pack and return collect change the order.

**Can the warehouse app create the shipment?**  
No. Staff create the shipment on the seller Orders page, then the warehouse scans the printed label.

**Is this the customer app?**  
No. The customer app shops, checks out, and tracks an order. The warehouse app packs, scans, and receives returns.
