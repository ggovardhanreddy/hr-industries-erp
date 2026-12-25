# Procurement Specification

*Last updated: 2026-12-25*

---

## 1. Overview

The procurement module manages the purchase workflow from internal request through to goods receipt and supplier billing.

> **Status:** `purchase_requests` table deployed (migration 0009). Supplier management, bills, payments fully deployed. Full PO + GRN flow is **planned**.

---

## 2. Critical Business Rules

> **Rule 1: Do NOT auto-purchase.** The system may identify low stock and generate a purchase request, but it must NEVER automatically place an order. All purchasing requires a human decision and explicit approval.

> **Rule 2: Do NOT count pending orders as stock.** A purchase request or PO does NOT increase `current_stock`. Stock is only added when goods are physically received.

---

## 3. Purchase Request → Bill Flow

```
Step 1: PURCHASE REQUEST (✅ Schema, 🔄 API)
  purchase_requests: status=pending, category, quantity_required, priority
  ↓
Step 2: APPROVAL (🔄)
  Manager/Owner approves (status=approved) or rejects
  ↓
Step 3: PURCHASE ORDER (❌ Planned)
  External order placed; status=ordered
  ↓
Step 4: GOODS RECEIPT (❌ Planned)
  Goods received; medicine_batches / feed_transactions / inventory_transactions created
  status=received
  ↓
Step 5: BILL (✅ Fully deployed)
  Supplier invoice entered; journal entry created; payment created with approval workflow
```

---

## 4. Supplier Management

Fully deployed via `/api/v1/finance/suppliers`.

Key fields: `name`, `code`, `industry` (dairy/poultry/paper/shared), `account_id FK → accounts`, `opening_balance`, `deleted_at` (soft delete)

---

## 5. Bills (Accounts Payable)

Fully deployed via `/api/v1/finance/bills`.

**Bill Status:** `draft` → `pending` → `approved` → `paid` / `partial` / `overdue` / `cancelled`

---

## 6. Purchase Request Table Details

| Field | Description |
|---|---|
| `pr_number` | Auto-generated e.g. PR-2026-001 |
| `category` | medicine/feed/cleaning_material/veterinary/equipment/tools/spare_parts/other |
| `item_id` | References medicine_items or feed_items or inventory_items |
| `quantity_required` | REAL > 0 |
| `priority` | low/normal/high/urgent |
| `status` | pending/approved/rejected/ordered/received/cancelled |
| `requested_by FK` | → employees |
| `approved_by FK` | → users |

---

## 7. API Endpoints

### Suppliers

| Method | Path | Status |
|---|---|---|
| `GET/POST/PATCH/DELETE` | `/api/v1/finance/suppliers` | ✅ |

### Bills

| Method | Path | Status |
|---|---|---|
| `GET/POST/PATCH` | `/api/v1/finance/bills` | ✅ |

### Purchase Requests

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/v1/procurement/requests` | List requests | 🔄 In Progress |
| `POST` | `/api/v1/procurement/requests` | Create request | 🔄 In Progress |
| `PATCH` | `/api/v1/procurement/requests/:id` | Update status | 🔄 In Progress |
| `POST` | `/api/v1/procurement/po` | Create purchase order | ❌ Planned |
| `POST` | `/api/v1/procurement/grn` | Create goods receipt | ❌ Planned |

---

## 8. Business Rules

| Rule | Enforcement |
|---|---|
| Do not auto-purchase | Manual approval required |
| Pending orders do not count as stock | Only GRN adds to stock |
| All purchases require a bill | Finance team must enter bill |
| Bills require approval before payment | Payment approval workflow |
| Payment requires multi-partner approval | `approval_requests` + `approval_votes` |
