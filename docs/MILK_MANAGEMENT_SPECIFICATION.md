# Milk Management Specification

*Last updated: 2026-12-25*

---

## 1. Overview

The milk management module records daily milk production per cow, enforces quality and withholding rules, and provides aggregated reporting.

> **Status:** Core milk recording (`milk_records`) is fully deployed. Withholding integration (migration 0009) deployed at schema level. Withholding management API is **in progress**.

---

## 2. Recording Rules

### Session Structure

| Session | Column | Typical Time |
|---|---|---|
| Morning | `morning_qty` | 05:00–07:00 |
| Evening | `evening_qty` | 17:00–19:00 |
| Afternoon | `afternoon_qty` | 11:00–13:00 (optional) |

The `session` field: `full_day` / `morning` / `evening` / `afternoon`

### Uniqueness Constraint
```
UNIQUE(company_id, cow_id, collection_date)
```
One milk record per cow per day.

> **Known Limitation:** The API uses INSERT which fails on duplicate date. UPSERT handling needed.

### Quality Fields
- `fat_percent`, `snf_percent` — optional, from fat analyser
- `rejected_qty` — quantity rejected
- `verification_status`: `pending` → `verified` / `disputed`

---

## 3. Milk Withholding Periods

> **Critical Rule:** Withheld milk is NOT saleable and must be discarded.

### How Withholding Works

```
Medicine administered (withholding_days > 0)
  → milk_withholding created:
    start_date = admin_date
    release_date = start_date + withholding_days
    status = 'active'
  → cows.withholding_active = 1
  → New milk_records: is_saleable = 0, withholding_id = <record>

On release_date → status = 'expired' (auto)
OR vet releases early → status = 'released', actual_release_date set
  → cows.withholding_active = 0
  → New milk_records: is_saleable = 1
```

Withholding days must come from medicine datasheet or vet prescription, never from system auto-suggestion.

---

## 4. Daily Closing Reconciliation

The `daily_farm_closing` table tracks end-of-day reconciliation. Milk closing step requires:
1. All active cows have a milk record (or explicitly marked dry/sick)
2. Withheld milk separated from saleable milk
3. `milk_complete = 1` on the closing record

**Closing Status:** `open` → `reviewed` → `closed` (can be reopened with reason)

---

## 5. Fat/SNF Tracking

- `fat_percent` and `snf_percent` are optional
- Used for quality bonus calculations with milk buyers
- Included in 30-day milk summary endpoint averages

---

## 6. Milk Sales and Customer Tracking

> **Status:** Milk sales tracking as a dedicated module is **not yet implemented**.

Currently: invoices can be created for milk sales via `/api/v1/finance/invoices`.

Planned: `/api/v1/dairy/milk-sales` endpoint linking despatch records to customers, with filter `is_saleable = 1`.

---

## 7. API Endpoints

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/v1/dairy/cows/:id/milk` | Last 90 days milk records | ✅ |
| `POST` | `/api/v1/dairy/cows/:id/milk` | Record milk entry | ✅ |
| `GET` | `/api/v1/dairy/milk/today` | Today's total across all cows | ✅ |
| `GET` | `/api/v1/dairy/milk/summary` | 30-day daily summary | ✅ |
| `GET` | `/api/v1/dairy/milk/cow-wise` | Date-range per-cow breakdown | ❌ Planned |
| `GET` | `/api/v1/dairy/milk/withholding` | Active withholding periods | 🔄 In Progress |
| `POST` | `/api/v1/dairy/milk/withholding` | Create withholding manually | 🔄 In Progress |
| `PATCH` | `/api/v1/dairy/milk/withholding/:id/release` | Vet release early | 🔄 In Progress |
| `GET/POST` | `/api/v1/dairy/milk/closing` | Get/create daily closing record | 🔄 In Progress |
| `POST` | `/api/v1/dairy/milk-sales` | Record milk despatch | ❌ Planned |

---

## 8. Business Rules

| Rule | Enforcement |
|---|---|
| One milk record per cow per day | UNIQUE(company_id, cow_id, collection_date) |
| Withheld milk `is_saleable = 0` | Application when `withholding_active = 1` |
| Withheld milk not in sales | Filter `is_saleable = 1` for despatch |
| Withholding starts on first administration | Application creates `milk_withholding` |
| Withholding release requires explicit action | Manual or auto-expiry |
| Daily closing requires milk entries for all cows | Checklist `milk_complete` |
| Calf milk tracked in `calf_milk_feeding` | Deducted in closing |
