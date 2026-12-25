# Cleaning and Dung Management Specification

*Last updated: 2026-12-25*

---

## 1. Overview

The cleaning module manages recurring and one-time cleaning task schedules. The dung module tracks daily collection and sale of manure. These modules are **distinct** — a cleaning log entry and a dung collection entry represent different activities and must NOT be double-counted.

> **Status:** Database schema (migration 0007) is deployed. API endpoints are **in progress**.

---

## 2. Cleaning Schedule Types

### Task Types (`cleaning_tasks.task_type`)
`cow_washing`, `cow_bathing`, `shed_cleaning`, `floor_washing`, `drainage`, `feeding_area`, `water_trough`, `calf_area`, `disinfection`, `waste_removal`, `equipment_cleaning`, `other`

### Recurrence Options
`morning`, `evening`, `daily`, `weekly`, `monthly`, `one_time`

### Entity Scope
`cow`, `calf`, `shed`, `area`, `equipment`

---

## 3. Cleaning Log Completion Workflow

```
Cron generates cleaning_logs from active cleaning_tasks
  → status = 'pending'

Worker performs cleaning → status = 'in_progress'
  → Records actual_start

Cleaning completed → status = 'completed'
  → actual_finish, photos (JSON), materials_used (JSON)

Supervisor verifies → verified_by + verified_at set

Past due without completion → status = 'overdue' (auto)
Intentionally not done → status = 'skipped' (manual)
```

### Status Values: `pending` → `in_progress` → `completed` / `skipped` / `overdue`

---

## 4. Dung Collection and Sales

### Dung Collection (`dung_collections`)
- `collection_date`, `collection_time`
- `source_type`: `cow` / `calf` / `shed` / `area`
- `quantity`, `unit` (kg / tonne / bags / loads / trolley)
- `processing_type`: `raw` / `composted` / `biogas` / `sold` / `disposed`

### Dung Sales (`dung_sales`)
- `sale_date`, `customer_id FK` (nullable), `customer_name`
- `quantity`, `unit`, `rate_per_unit`, `total_amount`, `amount_received`, `payment_date`

---

## 5. Preventing Double-Counting

> **Important Rule:** Cleaning logs and dung collection are separate activities.

| Activity | Recorded In | Represents |
|---|---|---|
| Cleaning the shed floor | `cleaning_logs` | Labour/time for cleaning |
| Collecting dung from shed | `dung_collections` | Physical quantity of dung removed |

**Rule:** Do not auto-create a dung collection when a cleaning log is completed. These are separate data entry steps.

**Example:** Worker cleans Shed A:
1. Mark `cleaning_logs` record for Shed A as `completed` → captures labour
2. Separately enter `dung_collections` record → captures dung inventory

---

## 6. API Endpoints

### Cleaning

| Method | Path | Description | Status |
|---|---|---|---|
| `GET/POST` | `/api/v1/cleaning/tasks` | List / create schedule | 🔄 In Progress |
| `PATCH` | `/api/v1/cleaning/tasks/:id` | Update schedule | 🔄 In Progress |
| `GET` | `/api/v1/cleaning/logs` | List logs (filter: date, status) | 🔄 In Progress |
| `GET` | `/api/v1/cleaning/logs/today` | Today's logs | 🔄 In Progress |
| `PATCH` | `/api/v1/cleaning/logs/:id/complete` | Complete a log | 🔄 In Progress |
| `PATCH` | `/api/v1/cleaning/logs/:id/verify` | Verify completion | 🔄 In Progress |

### Dung

| Method | Path | Description | Status |
|---|---|---|---|
| `GET/POST` | `/api/v1/dung/collections` | List / record collection | 🔄 In Progress |
| `GET` | `/api/v1/dung/collections/summary` | Date-range summary | 🔄 In Progress |
| `GET/POST` | `/api/v1/dung/sales` | List / record sale | 🔄 In Progress |

---

## 7. Business Rules

| Rule | Enforcement |
|---|---|
| Cleaning logs generated from task schedules | Cron job or on-demand |
| Cleaning and dung are separate data entry | Application — no auto-create |
| Skipped tasks recorded | `status = 'skipped'` with reason |
| Completed tasks can be verified | `verified_by` + `verified_at` |
| Overdue tasks flagged automatically | Cron sets `status = 'overdue'` |
| Daily closing checks cleaning complete | `daily_farm_closing.cleaning_complete = 1` |
| Daily closing checks dung recorded | `daily_farm_closing.dung_complete = 1` |
