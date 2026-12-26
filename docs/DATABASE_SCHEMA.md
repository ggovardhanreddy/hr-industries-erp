# HR INDUSTRIES ERP — Database Schema Reference

**Database:** Cloudflare D1 (SQLite-compatible)  
**Migration file:** `db/migrations/0001_initial.sql`  
**Applied migrations:** 0001–0006 (0004–0006 archived, manual-only)

---

## Table Index

| # | Table | Module | Purpose |
|---|---|---|---|
| 1 | `users` | Auth | Login credentials and profile |
| 2 | `companies` | Core | Company settings |
| 3 | `partners` | Core | Business partners with roles |
| 4 | `audit_logs` | Core | Immutable audit trail |
| 5 | `accounts` | Finance | Chart of accounts |
| 6 | `journal_entries` | Finance | Double-entry accounting |
| 7 | `journal_lines` | Finance | Individual debit/credit lines |
| 8 | `suppliers` | Finance | Purchase suppliers |
| 9 | `customers` | Finance | Sales customers |
| 10 | `bills` | Finance | Purchase bills/expenses |
| 11 | `invoices` | Finance | Sales invoices |
| 12 | `invoice_lines` | Finance | Line items for bills and invoices |
| 13 | `bank_accounts` | Finance | Bank and cash accounts |
| 14 | `payments` | Finance | Outgoing/incoming payments |
| 15 | `payment_allocations` | Finance | Link payments to bills/invoices |
| 16 | `approval_requests` | Approvals | Payment approval tracking |
| 17 | `approval_votes` | Approvals | Individual approval/rejection votes |
| 18 | `cows` | Dairy | Cow master records |
| 19 | `milk_records` | Dairy | Daily milk collection per cow |
| 20 | `cow_health_records` | Dairy | Veterinary and health events |
| 21 | `cow_breeding_records` | Dairy | Heat, insemination, calving |
| 22 | `poultry_batches` | Poultry | Batch master |
| 23 | `poultry_bird_counts` | Poultry | Daily bird count (mortality, arrivals) |
| 24 | `egg_collections` | Poultry | Daily egg collection |
| 25 | `poultry_feed_records` | Poultry | Feed distribution per batch |
| 26 | `paper_machines` | Paper | Machine master |
| 27 | `paper_production` | Paper | Daily production records |
| 28 | `machine_maintenance` | Paper | Maintenance and breakdown events |
| 29 | `inventory_items` | Inventory | Item master |
| 30 | `inventory_transactions` | Inventory | Stock movement ledger |
| 31 | `tasks` | Tasks | Task and checklist engine |
| 32 | `notifications` | Notifications | In-app notification store |
| 33 | `documents` | Documents | File metadata (body in R2) |
| 34 | `entity_links` | Core | Flexible many-to-many entity relations |

Also from migration 0003:
| 35 | `employees` | HR | Employee master + attendance |

---

## Key Constraints & Rules

### Double-Entry Accounting
```sql
CONSTRAINT je_balanced CHECK (
  status != 'posted'
  OR (ABS(total_debit - total_credit) < 0.01 AND total_debit > 0)
)
```
Posted journal entries must balance to the penny.

### Journal Lines — One Side Only
```sql
CONSTRAINT jl_one_side CHECK (NOT (debit > 0 AND credit > 0))
```
A journal line is either a debit or a credit, never both.

### Bill/Invoice — Paid ≤ Total
```sql
CONSTRAINT bill_paid_lte_total CHECK (paid_amount <= total_amount)
CONSTRAINT inv_paid_lte_total  CHECK (paid_amount <= total_amount)
```

### Invoice Lines — One Parent
```sql
CONSTRAINT il_one_parent CHECK (
  (invoice_id IS NOT NULL AND bill_id IS NULL) OR
  (invoice_id IS NULL AND bill_id IS NOT NULL)
)
```

### Payment Allocations — One Target
```sql
CONSTRAINT pa_one_target CHECK (
  (bill_id IS NOT NULL AND invoice_id IS NULL) OR
  (bill_id IS NULL AND invoice_id IS NOT NULL)
)
```

### Approval Votes — One Vote Per Partner
```sql
UNIQUE(approval_request_id, partner_id)
```

---

## ID Convention

All IDs are `TEXT NOT NULL PRIMARY KEY`, generated in application code as:
```typescript
crypto.randomUUID().replace(/-/g, '').substring(0, 26)
```
Stored as short ULIDs (26-character hex strings).

---

## Timestamp Convention

All timestamps use `TEXT NOT NULL DEFAULT (datetime('now'))` in SQLite format: `YYYY-MM-DD HH:MM:SS` (UTC).

---

## Soft Deletes

The following tables support soft deletion via `deleted_at TEXT`:
- `cows` — `deleted_at`, status set to 'sold'
- `poultry_batches` — `deleted_at`
- `paper_machines` — `deleted_at`
- `suppliers` — `deleted_at`
- `customers` — `deleted_at`

All queries against these tables must include `WHERE deleted_at IS NULL`.

---

## Industry Enum

Used across multiple tables:
```
'dairy' | 'poultry' | 'paper' | 'shared'
```

---

## Status Enums by Table

| Table | Status values |
|---|---|
| `partners` | `invited`, `active`, `suspended` |
| `journal_entries` | `draft`, `posted`, `reversed` |
| `bills` | `draft`, `pending`, `approved`, `paid`, `partial`, `overdue`, `cancelled` |
| `invoices` | (same as bills) |
| `payments` | `pending_approval`, `approved`, `rejected`, `paid`, `cancelled` |
| `approval_requests` | `pending`, `fully_approved`, `rejected` |
| `approval_votes` | `approved`, `rejected` |
| `cows` | `active`, `dry`, `pregnant`, `sold`, `dead` |
| `poultry_batches` | `active`, `closed`, `sold` |
| `paper_machines` | `active`, `idle`, `maintenance`, `breakdown` |
| `machine_maintenance` | `open`, `in_progress`, `resolved` |
| `tasks` | `pending`, `in_progress`, `completed`, `rejected`, `overdue` |

---

## Missing Tables (Planned Migrations)

| Table | Migration | Purpose |
|---|---|---|
| `token_blacklist` | 0007 | Server-side logout/invalidation |
| `r2_uploads` | 0008 | R2 file metadata with entity links |
| `employee_attendance` | 0009 | Daily attendance records |
| `employee_leaves` | 0009 | Leave requests and approvals |
| `employee_salaries` | 0009 | Salary payment history |
| `grass_stock` | 0010 | Grass/fodder stock ledger |
| `feed_stock` | 0010 | Feed stock ledger per industry |
| `asset_register` | 0011 | Fixed asset tracking |
| `migration_history` | 0012 | Track applied migrations |
