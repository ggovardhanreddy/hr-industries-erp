# Health and Medicine Specification

*Last updated: 2026-12-25*

---

## CRITICAL SAFETY RULE

> **The system MUST NEVER auto-diagnose, auto-prescribe, or suggest a diagnosis or treatment.** All diagnoses and prescriptions must come from a qualified veterinarian. The system is a record-keeping tool only.

---

## 1. Overview

The health module has two layers:
1. **Health Observations** (`health_observations`) — daily/event symptom observations by farm workers
2. **Veterinary Records** (`cow_health_records`) — formal vet visits, diagnoses, treatments
3. **Prescriptions** (`prescriptions` + `prescription_items`) — vet-authorised treatment plans
4. **Medicine Administration** (`medicine_administrations` + `medicine_schedules` + `medicine_dose_log`) — dose delivery

---

## 2. Health Observation Workflow

```
Farm Worker notices symptom → Record in health_observations
  - entity_type: cow / calf
  - symptom (from enumerated list)
  - severity: mild / moderate / severe / critical
  - temperature (if measured)
  - requires_vet: 0 or 1

severity='severe' or 'critical' OR requires_vet=1
  → URGENT ALERT: notification_event type='health_alert_urgent'
  → Push notification: "Contact veterinarian immediately"
  → System NEVER suggests diagnosis
```

### Allowed Symptoms (enumerated)
`cough`, `nasal_discharge`, `fever`, `reduced_appetite`, `reduced_milk`, `weakness`, `dullness`, `diarrhoea`, `abnormal_behaviour`, `breathing_difficulty`, `wound`, `swelling`, `limping`, `eye_discharge`, `udder_issue`, `skin_issue`, `other`

### Severity Alert Rules

| Severity | Alert Action |
|---|---|
| `mild` | No automatic alert |
| `moderate` | No automatic alert |
| `severe` | High-priority push to managers/owner |
| `critical` | Urgent push to all managers/owner |

---

## 3. Veterinary Prescription Requirements

> **Rule:** Medicine administration CANNOT proceed without a prescription created by a veterinarian.

### Prescription Creation Flow

```
Vet examines → Create cow_health_record (type='examination' or 'treatment')
  → Create prescription (vet_name required, vet_contact required)
    → Add prescription_items (medicine_id, dose_amount, frequency, duration_days, route)
      → Create medicine_schedule from prescription_item
        → Farm workers administer doses
          → medicine_dose_log updated per dose
          → medicine_administrations created (IMMUTABLE)
          → stock deducted from medicine_items.current_stock
```

---

## 4. Treatment Status Tracking

### Prescription Status: `active` → `completed` / `cancelled`

### Medicine Schedule Status: `active` → `completed` / `cancelled` / `paused`

### Dose Log Status (per individual dose)

| Status | Meaning |
|---|---|
| `pending` | Due, not yet given |
| `given` | Administered successfully |
| `missed` | Time passed, dose not given |
| `delayed` | Given but later than scheduled |
| `skipped` | Intentionally not given |
| `cancelled` | Schedule cancelled before this dose |

---

## 5. Medicine Administration Immutability Rules

> **Rule:** `medicine_administrations` records are **immutable**. Once created, they may NEVER be updated or deleted.

Rationale: Legal compliance, stock traceability, withholding period calculations.

If a dose was recorded in error:
- Original record stays
- Flag the error in `cow_journal` with a note
- Future feature: corrective record

---

## 6. Medicine Stock Deduction

When a dose is given:
1. `medicine_dose_log.status` → `given`, `stock_deducted = 1`
2. `medicine_administrations` record created
3. `medicine_items.current_stock -= quantity_used`
4. `medicine_batches.remaining_qty -= quantity_used` (FIFO — oldest non-expired batch first)

**Duplicate deduction prevention:**
- `stock_deducted` flag prevents double-counting
- `UNIQUE(schedule_id, scheduled_date, scheduled_time)` prevents duplicate dose log entries

---

## 7. API Endpoints

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/v1/dairy/cows/:id/health` | Health records for a cow | ✅ |
| `POST` | `/api/v1/dairy/cows/:id/health` | Add health record | ✅ |
| `GET/POST` | `/api/v1/medicines/observations` | List / record symptom observation | 🔄 In Progress |
| `GET/POST` | `/api/v1/medicines/prescriptions` | List / create prescription | 🔄 In Progress |
| `GET` | `/api/v1/medicines/prescriptions/:id` | Prescription + items | 🔄 In Progress |
| `POST` | `/api/v1/medicines/prescriptions/:id/items` | Add medicine line | 🔄 In Progress |
| `GET` | `/api/v1/medicines/schedules` | Active schedules | 🔄 In Progress |
| `GET` | `/api/v1/medicines/schedules/today` | Today's pending doses | 🔄 In Progress |
| `POST` | `/api/v1/medicines/schedules/:id/doses/:date/give` | Mark dose given | 🔄 In Progress |
| `POST` | `/api/v1/medicines/schedules/:id/doses/:date/skip` | Skip dose | 🔄 In Progress |
| `GET` | `/api/v1/medicines/administrations` | Administration history | 🔄 In Progress |

---

## 8. Business Rules Summary

| Rule | Enforcement |
|---|---|
| Never auto-diagnose or auto-prescribe | Application — no AI diagnosis feature |
| Severe/critical symptoms trigger notifications | Application cron logic |
| Prescriptions require `vet_name` | Schema NOT NULL |
| Medicine administration is immutable | Application policy (no UPDATE/DELETE) |
| Stock deducted only once per dose | `stock_deducted` flag |
| Withholding period starts on first administration | Application creates `milk_withholding` |
