# Notification Specification

*Last updated: 2026-12-25*

---

## 1. Overview

The notification system delivers timely alerts and reminders across multiple channels. Built around `notification_events` (canonical record) with per-device delivery tracking in `notification_deliveries`.

> **Status:** Database schema (migration 0008) is deployed. Push delivery mechanism is **in progress**.

---

## 2. Notification Event Types (21 types)

| Event Type | Trigger | Priority |
|---|---|---|
| `medicine_due` | Scheduled dose is due now | high |
| `medicine_missed` | Dose not given by scheduled time | high |
| `medicine_upcoming` | Reminder before dose due | normal |
| `treatment_ending` | Prescription course ending in 1-2 days | normal |
| `vet_followup` | Vet follow-up visit due | high |
| `vaccination_due` | Scheduled vaccination date | high |
| `deworming_due` | Scheduled deworming date | normal |
| `health_check` | Routine health check scheduled | normal |
| `health_alert_urgent` | Severe/critical health observation | urgent |
| `calving_expected` | Expected calving date approaching | high |
| `feed_low_stock` | Feed item at/below reorder level | normal |
| `medicine_low_stock` | Medicine at/below reorder level | normal |
| `medicine_expiry` | Batch expiring within 30 days | normal |
| `cleaning_due` | Scheduled cleaning task due | low |
| `dung_collection` | Dung collection reminder | low |
| `worker_task` | Task assigned to worker | normal |
| `breeding_followup` | Post-insemination check due | normal |
| `pregnancy_milestone` | Pregnancy milestone | normal |

---

## 3. Idempotency Key Format

Every event has a unique `idempotency_key` (UNIQUE constraint):

Format: `{event_type}:{entity_type}:{entity_id}:{date_or_slot}`

Examples:
```
medicine_due:cow:cow-uuid:2026-12-25:08:00
feed_low_stock:feed_item:feed-uuid:2026-12-25
health_alert_urgent:cow:cow-uuid:2026-12-25:obs-uuid
```

**Rule:** Before creating a `notification_event`, check for existing record with same `idempotency_key` and `status != 'cancelled'`. If exists, do not create duplicate.

---

## 4. Cron Schedule

```
*/15 * * * *   (every 15 minutes)
```

Each cron run:
1. Queries `notification_events WHERE status='pending' AND scheduled_for <= now()`
2. Sends via each user's preferred channel
3. Updates `notification_deliveries.status` and `sent_at`
4. Updates `notification_events.status = 'sent'`

Same cron also generates new events (checks upcoming doses, low stock, expiry, calving dates).

---

## 5. Push Token Registration

Device tokens in `push_tokens`: `user_id FK`, `platform (web/android/ios)`, `token`, `is_active`

Unique: `(user_id, platform, token)` — same token cannot be registered twice.

Registration: `POST /api/v1/notifications/tokens`

---

## 6. Delivery Channels

| Channel | Technology | Status |
|---|---|---|
| `in_app` | DB flag + polling | 🔄 In Progress |
| `web_push` | Web Push API (VAPID) | ❌ Planned |
| `fcm_android` | Firebase Cloud Messaging | ❌ Planned |
| `fcm_ios` | FCM (APNs gateway) | ❌ Planned |
| `email` | Email service | ❌ Planned |

**Currently working:** Notifications stored in `notifications` table and displayed in-app.

---

## 7. User Preferences

`notification_preferences` table: one row per user per event_type.

| Field | Default | Description |
|---|---|---|
| `in_app` | 1 | Show in-app notification |
| `web_push` | 1 | Send web push |
| `fcm` | 1 | Send mobile push |
| `email` | 0 | Send email |
| `advance_minutes` | 30 | How early to send reminders |

---

## 8. Duplicate Prevention Strategy

Three layers:
1. **Idempotency key** — UNIQUE constraint on `notification_events.idempotency_key`
2. **Status check** — before create, check existing key with status != cancelled
3. **Delivery tracking** — per-device; already-sent not retried unless `failed`

---

## 9. Timezone

> **Rule:** All timestamps in DB are UTC. Display in **Asia/Kolkata (IST, UTC+5:30)**.

---

## 10. API Endpoints

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/v1/notifications` | List user's notifications | 🔄 In Progress |
| `PATCH` | `/api/v1/notifications/:id/read` | Mark as read | 🔄 In Progress |
| `POST` | `/api/v1/notifications/mark-all-read` | Mark all read | 🔄 In Progress |
| `POST` | `/api/v1/notifications/tokens` | Register push token | 🔄 In Progress |
| `GET/PUT` | `/api/v1/notifications/preferences` | User preferences | 🔄 In Progress |

---

## 11. Business Rules

| Rule | Enforcement |
|---|---|
| Idempotency key unique | DB UNIQUE constraint |
| No duplicate events | Idempotency key check before create |
| Cron every 15 minutes | Cloudflare cron trigger |
| All times stored UTC | SQLite `datetime('now')` |
| Display times in IST | Frontend timezone conversion |
| User can opt out per event type | `notification_preferences` table |
| Expired events (past 24h, unsent) cancelled | Cron cleanup |
