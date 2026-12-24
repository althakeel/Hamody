# Hamody Orders page — manifest conditions

**Who this is for:** Store owner, staff, warehouse, and operations  
**Page:** `https://www.hamody.com/store/orders`  
**Date:** 24 December 2026  
**Language:** English. The seller dashboard is English only, left to right.

This document lists the **conditions** that decide which orders go into each manifest on the Orders page, and what happens when a condition fails.

There are three Excel files on that page:

| Button | File | Who it is for |
|---|---|---|
| **Export Manifest Excel** | `order-manifest-{count}-orders-{date}.xlsx` | Warehouse packing list for the orders staff selected |
| **Re-download Next Drop manifest** | `nextdrop-manifest-{count}-orders-{date}.xlsx` | Warehouse list of orders already sent to Next Drop |
| **Export today pickup Excel** / **Export selected pickup Excel** | Pickup Excel | EMX / Waslah pickup list |

---

## 1. Business day used by the automatic lists

Today’s Next Drop manifest and today’s pickup Excel use Dubai time.

The business day starts at **10:00** and ends at **10:00** the next day.

Example: from 24 December 10:00 until 25 December 10:00 counts as that business day.

If the Orders date filter is **Last 4 hours**, the Next Drop manifest uses the last 4 hours instead of the full business day.

---

## 2. Export Manifest Excel

This is the selected-order warehouse manifest.

### When the button appears

Staff must tick at least one order. The blue selected-orders bar then shows:

**Export Manifest Excel ({selected count})**

### Conditions to export

| Condition | Required? |
|---|---|
| At least one order is selected | Yes |
| Order already sent to a courier | No |
| Order already has an AWB | No |
| Order is packed | No |
| Order is Next Drop or EMX | No |
| Order is inside today’s business day | No |

Any selected order can go in this file: new, packed, shipped, Next Drop, Waslah / EMX, or not yet sent.

### What stops the export

| Situation | Result |
|---|---|
| No order is selected | **Select orders first, then export the manifest** |
| Selected orders have no product lines and no fallback row | **No product lines found on selected orders** |

### What the file contains

One row per product line. If one order has two products, the file has two rows. Order number, courier, customer, phone, and AWB are merged on those rows.

Columns:

- Order Number
- Courier
- Customer Name
- Customer Phone
- Product
- Variant
- Color
- Size / Number
- Qty
- SKU
- AWB

Courier on the row:

1. **Next Drop** if the order has a Next Drop AWB, Next Drop processed, courier Next Drop, or tracking starting with `ND`
2. Else **Waslah** if the order has a Waslah order id
3. Else **EMX** if the order was sent to EMX / Waslah
4. Else the courier name saved on the order
5. Else blank

AWB on the row, first match:

1. Next Drop AWB
2. Waslah AWB
3. EMX tracking number
4. Waslah tracking number
5. Direct EMX AWB
6. Order `trackingId`

If the order is not shipped yet, Courier and AWB can be blank. The row still exports.

---

## 3. Re-download Next Drop manifest

This file is only for orders **already sent to Next Drop**.

### When an order counts as sent to Next Drop

The order is **out** if status is:

- `CANCELLED`
- `REFUNDED`
- `PAYMENT_FAILED`
- `TRASH`
- `DELETED`

Otherwise the order is **in** if any of these is true:

- Next Drop `processedAt`, `lastStatusSyncAt`, or `lastEventAt` is set
- Next Drop `processed` is true
- Next Drop AWB is saved
- Courier is `NextDrop` or `Next Drop`

### Time window when nothing is selected

| Orders date filter | Window |
|---|---|
| Last 4 hours | Last 4 hours |
| Any other filter, including Today | Current business day, 10:00 to 10:00 Dubai time |

Send time used for the window:

1. Next Drop `processedAt`
2. Else `lastStatusSyncAt`
3. Else `lastEventAt`
4. If none of those exist, the order `createdAt` is used

The send time must be **on or after** the window start and **before** the window end.

### Conditions when orders are selected

When staff have ticked orders, the export uses **only the selected orders that were sent to Next Drop**. It does **not** fall back to “all of today”.

A selected order that was never sent to Next Drop is left out.

### What stops the export

| Situation | Result |
|---|---|
| Orders are selected, but none of them were sent to Next Drop | **None of the selected orders were sent to Next Drop** |
| Nothing selected, filter is Last 4 hours, and no Next Drop send in that window | **No Next Drop shipments in the last 4 hours** |
| Nothing selected, and no Next Drop send in today’s business day | **No Next Drop shipments today yet** |

### Button count

The number on the button is:

- Selected: how many **selected** orders are Next Drop sends **inside the current window**
- Not selected: how many Next Drop sends are inside the current window

The file uses the same columns as **Export Manifest Excel**.

---

## 4. Pickup Excel (EMX / Waslah)

This is the pickup manifest for orders sent to EMX through Waslah.

### When an order counts as sent to EMX

The order is **out** if status is:

- `CANCELLED`
- `REFUNDED`
- `PAYMENT_FAILED`
- `TRASH`
- `DELETED`

Otherwise the order is **in** if any of these is true:

- Waslah pickup requested time is set
- Order pickup requested time is set
- Waslah `processedAt` is set
- Waslah order id is saved
- Status is `PICKUP_REQUESTED`

### Today’s list

Today’s pickup Excel includes an order only when its **EMX send time** is inside the current business day (10:00 to 10:00 Dubai).

Send time, first match:

1. Waslah `pickupRequestedAt`
2. Order `pickupRequestedAt`
3. Waslah `processedAt`

If none of those times exist, the order is **not** in today’s automatic list, even if a Waslah order id exists.

### Selected list

When staff have ticked orders, pickup Excel uses only the selected orders that are already in **today’s** EMX send list.

Then each of those orders must still pass one of these:

- Sent to EMX, as in the section above
- **Or** pickup-ready: status `WAITING_FOR_PICKUP`, `PICKUP_REQUESTED`, or `PICKED_UP`, or packed, or pickup already requested

### What stops the export

| Situation | Result |
|---|---|
| Staff selected orders, but none of them were sent to EMX today | **None of these orders were sent to EMX** |
| Nothing selected, and no EMX send in today’s business day | **No orders sent to EMX today** |

Before the file downloads, Hamody refreshes missing EMX AWBs from Waslah, so Courier Reference is less likely to be blank.

Pickup Excel columns:

- Sno
- Order ID
- Courier
- Courier Reference
- SKU
- Shipment Description
- Quantity
- Amount

---

## 5. Quick comparison

| Condition | Export Manifest Excel | Next Drop manifest | Pickup Excel |
|---|---|---|---|
| Must select orders | Yes | No | No |
| Must already be sent to courier | No | Yes, Next Drop | Yes, EMX / Waslah |
| Cancelled / refunded / trash | Can still export if selected | Excluded | Excluded |
| Today 10:00 business day | Not used | Used when nothing is selected | Used |
| Last 4 hours filter | Not used | Used when nothing is selected | Not used |
| One row per product | Yes | Yes | Yes |
| AWB required | No | Next Drop AWB is one way to qualify | EMX reference filled after refresh when possible |

---

## 6. Staff checklist

1. For a packing list of any ticked orders, use **Export Manifest Excel**.
2. For Next Drop warehouse handover, use **Re-download Next Drop manifest**. Select the Next Drop orders, or leave none selected to take today’s Next Drop sends.
3. For EMX pickup, use **Export today pickup Excel**. Select orders first if only some of today’s EMX sends should go in the file.
4. Cancelled, refunded, failed payment, trash, and deleted orders do not go on the Next Drop or pickup manifests.
5. If a Next Drop or pickup button says there is nothing to export, check the send time, the 10:00 business day, and whether the order was actually booked on that courier.

---

## 7. Related documents

| Document | Use it for |
|---|---|
| [NEXTDROP_WASLAH.md](./NEXTDROP_WASLAH.md) | Next Drop and Waslah ship process |
| [ORDER_TRACKING_SHIPPING.md](./ORDER_TRACKING_SHIPPING.md) | Couriers and tracking |
| [WAREHOUSE_BARCODE_SCANNER.md](./WAREHOUSE_BARCODE_SCANNER.md) | EMX warehouse scan |
