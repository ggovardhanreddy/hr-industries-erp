# Calf Management Specification

*Last updated: 2026-12-25*

---

## 1. Overview

The calf management module tracks newborn and young calves from birth through weaning, sale, or transfer. Calves have their own dedicated table (`calves`) separate from the `cows` table, with references back to the mother cow.

> **Status:** Database schema (migration 0007) is deployed. API endpoints and UI pages are **in progress**.

---

## 2. Mother-Calf Relationship Rules

| Rule | Detail |
|---|---|
| A calf can have at most one mother | `calves.mother_id` nullable FK → `cows.id` |
| Mother must be in same company | FK enforced at DB level |
| Mother can be unknown | `mother_id` is NULL — allowed |
| A cow can have many calves | 1:many relationship |
| Twins are supported | Two separate rows in `calves` with same `mother_id` and `birth_date` |
| Calving event links back to breeding record | `cow_breeding_records.calf_id FK → cows.id` |

### Twin Support
Two separate `calves` records with same `mother_id` and `birth_date`. Each calf gets its own `calf_id`, ear tag, and tracking history.

---

## 3. Calf Lifecycle

```
BORN (status: active)
   │
   ├── Weight tracking (calf_weights)
   ├── Milk feeding (calf_milk_feeding)
   ├── Health observations / Medicine schedules
   │
   ▼
WEANED (status: weaned) — weaning_date set
   │
   ├──────────────────────┐
   ▼                      ▼
SOLD                TRANSFERRED
(status: sold)      (status: transferred)
   │
   ▼ (or any state)
DEAD (status: dead)
```

### Status Values

| Status | Meaning |
|---|---|
| `active` | Alive, being tracked |
| `weaned` | No longer milk-dependent |
| `sold` | Sold off-farm |
| `dead` | Deceased |
| `transferred` | Moved to another group |

---

## 4. Required Fields

| Field | Column | Required? | Notes |
|---|---|---|---|
| Business ID | `calf_id` | ✅ | Unique per company |
| Birth date | `birth_date` | ✅ | ISO date string |
| Sex | `sex` | ✅ | male / female |
| Mother | `mother_id` | ❌ Optional | FK → cows |
| Ear tag | `ear_tag` | ❌ Optional | Added in migration 0009 |

---

## 5. Weight Tracking

Weights recorded in `calf_weights`:
- `calf_id FK`, `weigh_date`, `weight_kg` (REAL > 0), `recorded_by FK → employees`
- No unique constraint on (calf_id, weigh_date) — multiple weighings allowed
- Birth weight ideally entered as first weight record
- Growth charts: ❌ Planned

---

## 6. Milk Feeding Tracking

Daily milk given to calves in `calf_milk_feeding`:
- `calf_id`, `feed_date`, `morning_qty`, `evening_qty`, `total_qty` (VIRTUAL computed), `feed_type`
- Feed types: `mothers_milk` / `other_milk` / `milk_replacer` / `calf_starter`

> **Important:** Milk given to calves must be deducted from saleable milk in the daily closing step.

---

## 7. API Endpoints

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/v1/dairy/calves` | List calves (filters: status, mother_id, shed) | 🔄 In Progress |
| `POST` | `/api/v1/dairy/calves` | Create calf | 🔄 In Progress |
| `GET` | `/api/v1/dairy/calves/:id` | Calf detail | 🔄 In Progress |
| `PATCH` | `/api/v1/dairy/calves/:id` | Update calf | 🔄 In Progress |
| `DELETE` | `/api/v1/dairy/calves/:id` | Soft delete | 🔄 In Progress |
| `GET` | `/api/v1/dairy/calves/:id/weights` | Weight history | 🔄 In Progress |
| `POST` | `/api/v1/dairy/calves/:id/weights` | Add weight | 🔄 In Progress |
| `GET` | `/api/v1/dairy/calves/:id/feeding` | Milk feeding history | 🔄 In Progress |
| `POST` | `/api/v1/dairy/calves/:id/feeding` | Record milk feeding | 🔄 In Progress |
| `GET` | `/api/v1/dairy/cows/:id/calves` | Calves of a specific cow | 🔄 In Progress |

### Expected Request: POST /api/v1/dairy/calves
```json
{
  "calf_id": "CALF-001",
  "mother_id": "cow-uuid",
  "birth_date": "2026-12-01",
  "sex": "female",
  "birth_weight_kg": 28.5,
  "shed": "Calf Pen A"
}
```

---

## 8. UI Pages Available

| Page | Status |
|---|---|
| Calves list `/dairy/calves` | 🔄 In Progress |
| Add Calf modal | 🔄 In Progress |
| Calf detail page | 🔄 In Progress |
| Weight chart | ❌ Planned |
| Calves tab on Cow 360 | 🔄 In Progress |
| Mobile calves screens | ❌ Planned |

---

## 9. Business Rules

| Rule | Enforcement |
|---|---|
| `calf_id` unique per company | DB UNIQUE(company_id, calf_id) |
| `birth_date` required | Schema NOT NULL |
| Twins: each has own row | Application requirement |
| Ear tag changes in `ear_tag_history` | Same as cows |
| Calf milk tracked separately | `calf_milk_feeding` table |
| Calf milk deducted in daily closing | Manual closing step |
| Soft delete only | `deleted_at` column |
| Health and medicine apply to calves | Polymorphic `entity_type='calf'` |
