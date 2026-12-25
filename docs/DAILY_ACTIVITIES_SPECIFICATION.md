# Daily Activities Specification

*Last updated: 2026-12-25*

---

## 1. Overview

The tasks module provides general-purpose activity and task management used across all industries (dairy, poultry, paper, shared). Tasks can be one-time or recurring, assigned to workers, and verified upon completion.

> **Status:** Tasks API and UI are fully deployed (`/api/v1/tasks`, Tasks board page).

---

## 2. Task Types

| `task_type` | Recurrence |
|---|---|
| `one_time` | Single occurrence |
| `daily` | Every day |
| `weekly` | Every week |
| `monthly` | Every month |
| `custom` | Defined by `recurrence_rule` field |

---

## 3. Task Priority

`low` / `medium` (default) / `high` / `urgent`

---

## 4. Task Status Workflow

```
Created → pending
  → Worker starts → in_progress
    → Completed → completed (completed_at set, optional photo_url)
    → Rejected → rejected (notes required)
  → Past due_time → overdue
```

---

## 5. Recurring Tasks

Schema supports `task_type=daily/weekly/monthly` and `parent_task_id`. However, automatic generation of recurring instances is **not yet implemented** as a cron job — recurring tasks must currently be created manually.

---

## 6. Worker Assignment

- `assigned_to` — TEXT field (can be employee ID, name, or team name)
- `start_time` — scheduled start (ISO timestamp)
- `due_time` — deadline (ISO timestamp)
- `completed_at` — when worker marked it complete

---

## 7. Verification Workflow

After worker marks `completed`:
- Supervisor reviews → task stays `completed` (accepted)
- Supervisor rejects → `status = 'rejected'`, reason in notes
- `verified_by` (FK → users) records who verified

---

## 8. Industry and Entity Linking

Tasks can be scoped to a specific industry and entity:
```json
{
  "industry": "dairy",
  "entity_type": "cow",
  "entity_id": "cow-uuid"
}
```
This allows the Cow 360 profile to show tasks for that cow.

---

## 9. API Endpoints

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/v1/tasks` | List tasks (filters: status, priority, industry, assigned_to) | ✅ |
| `POST` | `/api/v1/tasks` | Create task | ✅ |
| `GET` | `/api/v1/tasks/:id` | Task detail | ✅ |
| `PATCH` | `/api/v1/tasks/:id` | Update task | ✅ |
| `DELETE` | `/api/v1/tasks/:id` | Delete task (currently hard delete — should be soft) | ✅ |
| `POST` | `/api/v1/tasks/:id/complete` | Mark complete with notes + photo | ✅ |

---

## 10. UI Pages

| Page | Status |
|---|---|
| Task board (Kanban by status) `/tasks` | ✅ |
| Create Task modal | ✅ |
| Task detail view | ✅ |
| Recurring task management | ❌ Planned |
| Mobile task screens | ❌ Planned |

---

## 11. Business Rules

| Rule | Enforcement |
|---|---|
| Sub-tasks via `parent_task_id` | Schema self-referential FK |
| Completed tasks can be rejected | Status transition via PATCH |
| Overdue detection | `due_time < now AND status NOT IN ('completed','rejected')` |
| Recurring instance generation | ❌ Not yet automated — planned cron |
| Photo evidence on completion | Optional `photo_url` field |
| Tasks linked to any entity | `entity_type` + `entity_id` |
| ⚠️ Tasks currently hard-deleted | Should be changed to soft-delete |
