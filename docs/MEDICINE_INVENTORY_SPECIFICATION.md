# Medicine Inventory Specification

*Last updated: 2026-12-25*

---

## 1. Overview

The medicine inventory module manages physical stock of veterinary medicines on-farm. It uses a **transaction-based stock model** — the current stock is derived from a ledger of transactions (purchases, administrations, adjustments, wastage).

> **Status:** Database schema (migration 0007) is deployed. API endpoints are **in progress**.

---

## 2. Transaction-Based Stock Model

```
medicine_items.current_stock
  + purchase (medicine_batches)
  - administration (medicine_administrations)
  +/- adjustment (manual)
  - wastage/expiry write-off
```

The `current_stock` column is a denormalised running total kept in sync by application logic.

---

## 3. Batch Tracking with Expiry

Every medicine purchase creates a **batch** in `medicine_batches`:

| Field | Description |
|---|---|
| `medicine_id FK` | Links to medicine master |
| `batch_number` | Supplier's batch number |
| `expiry_date` | CRITICAL: used for expiry alerts |
| `quantity` | Total purchased |
| `remaining_qty` | Decremented as stock is used |
| `bill_id FK` | Linked purchase bill |

### FIFO Deduction
When dose administered: query batches by `expiry_date ASC`, deduct from oldest non-expired batch first.

---

## 4. Withholding Period Rules

> ⚠️ **Critical:** Milk produced during a withholding period is NOT saleable and must be discarded.

When medicine with withholding period is administered:
1. `milk_withholding` record created: `start_date = admin_date`, `release_date = start_date + withholding_days`
2. `cows.withholding_active = 1`
3. New `milk_records` get `is_saleable = 0`, `withholding_id = <record>`

Withholding ends when: date >= `release_date` (auto-expired) or vet explicitly clears (`actual_release_date` set).

Withholding days must come from: medicine datasheet or vet prescription. Never from system auto-suggestion.

---

## 5. Low Stock and Expiry Alerts

### Low Stock: `current_stock <= reorder_level`
- `notification_event.event_type = 'medicine_low_stock'`
- Action: create purchase request

### Expiry: batch `expiry_date <= today + 30 days` and `remaining_qty > 0`
- `notification_event.event_type = 'medicine_expiry'`
- Sent 30 days before expiry

Both triggered by cron job (`*/15 * * * *`).

---

## 6. Purchase Request Workflow

```
Low stock alert OR manual request
  → purchase_request created (status: pending, category: medicine)
  → Manager approves (status: approved) or rejects
  → Order placed externally (status: ordered)
  → Stock received → medicine_batch created + bill created (status: received)
```

> **Rule 1: Do NOT auto-purchase.** System creates requests; ordering is always manual.
> **Rule 2: Pending orders do NOT count as stock.** Only received batches add to `current_stock`.

---

## 7. Duplicate Deduction Prevention

```
Dose marked 'given'
  → stock_deducted == 0 → deduct stock, set stock_deducted = 1
  → stock_deducted == 1 → no-op (already deducted)
```

Plus: `UNIQUE(schedule_id, scheduled_date, scheduled_time)` prevents duplicate dose log entries.

---

## 8. API Endpoints

| Method | Path | Description | Status |
|---|---|---|---|
| `GET/POST` | `/api/v1/medicines/items` | List / add medicine | 🔄 In Progress |
| `GET/PATCH` | `/api/v1/medicines/items/:id` | Detail / update | 🔄 In Progress |
| `GET/POST` | `/api/v1/medicines/items/:id/batches` | List batches / record purchase | 🔄 In Progress |
| `GET` | `/api/v1/medicines/low-stock` | Below reorder level | 🔄 In Progress |
| `GET` | `/api/v1/medicines/batches/expiring` | Expiring batches | 🔄 In Progress |
| `GET/POST` | `/api/v1/medicines/purchase-requests` | List / create purchase request | 🔄 In Progress |
| `PATCH` | `/api/v1/medicines/purchase-requests/:id` | Update request status | 🔄 In Progress |
| `GET` | `/api/v1/medicines/withholding/active` | Cows with active withholding | 🔄 In Progress |

---

## 9. Business Rules Summary

| Rule | Enforcement |
|---|---|
| Stock tracked via transaction ledger | `medicine_batches` + `medicine_administrations` |
| FIFO deduction by expiry date | Application logic |
| Withholding created on administration | Application creates `milk_withholding` |
| Milk not saleable during withholding | `milk_records.is_saleable = 0` |
| Expiry alerts 30 days before | Cron + notification_events |
| No auto-purchase | Manual approval required |
| Pending orders not counted as stock | Only received batches count |
| Duplicate deduction prevented | `stock_deducted` flag |
| Administration records immutable | Application policy |
