# HR Industries – ERP Platform

Private business ERP for **HR Industries**: dairy farm (HR Farms), poultry and paper industry on one platform.

| Industry | Scope |
|----------|-------|
| 🐄 **HR Farms (dairy)** | Cows and calves, milk, health and medicine, feed, cleaning, dung, breeding, facilities, purchasing, milk sales, daily closing, backups |
| 🐓 **Poultry** | Batches, egg collection, mortality, feed |
| 📄 **Paper** | Machines, production, maintenance |

Shared: finance (bills, invoices, payments, bank), approvals, employees, documents, tasks, notifications, global search, reports.

---

## Stack (what is actually deployed)

| Part | Technology | Where |
|------|-----------|-------|
| Web | Next.js 14 (App Router, edge runtime) | Cloudflare Pages – `apps/web` |
| API | Cloudflare Workers + Hono + zod | `workers/api` |
| Database | Cloudflare D1 (SQLite) | `db/migrations` (0001–0010) |
| Files and backups | Cloudflare R2 | bound as `STORAGE` |
| Mobile | Flutter | `apps/mobile` – **still uses Supabase, not yet moved to the Workers API** |
| Legacy | Supabase SQL and functions | `supabase/` – not used by web or API |

Deploy: one GitHub Actions workflow, `.github/workflows/deploy.yml`, on every push to `main`
(Workers API → D1 migrations → Pages → Android APK).

---

## Run locally

```bash
pnpm install

# API
cd workers/api && npx wrangler dev

# Web (set NEXT_PUBLIC_API_URL to the API address)
cd apps/web && pnpm dev          # http://localhost:3000
```

Migrations are applied by `scripts/d1-migrate.py`, because D1 has no `ADD COLUMN IF NOT EXISTS`.
It runs each file, then checks that every column and key table exists, and fails the deploy if not.

---

## Login

Login is currently **disabled**: every request runs as the company owner
(`AUTH_DISABLED = "true"` in `workers/api/wrangler.toml` and `NEXT_PUBLIC_AUTH_DISABLED` in the deploy workflow).
Anyone with the link can view and change all data. To turn login back on, set both to `false` and redeploy.

---

## Business rules built in

- Pending purchase orders are not counted as stock; only a goods receipt raises stock.
- Approvals are owner/partner only. Purchases are never made automatically.
- Milk from cows under an active vet withholding is not saleable.
- A backup is "verified" only after a read-back with matching row counts. Restore is deliberately manual.
- The system records observations and vet records; it does not diagnose or prescribe.

---

## Status

| Area | Status |
|------|--------|
| Web app and Workers API (modules above) | Built and deployed |
| D1 migrations 0007–0010 | Applied with verification |
| Mobile app on the Workers API | Not done (Supabase-based) |
| 3D website, push notifications, live sync | Not done |
| Reports (Excel via `xlsx`, printable report) | Built (web). Not verified against live data |
| Automated tests and PR build checks | Not done |
| Double-entry posting for purchases and milk sales | Not done |
| Roles beyond owner and partner | Not done |
| Tested restore process | Not done |

Many routes have only been type-checked, not exercised against real data.

**Known gaps (web screens calling API routes that do not exist):** `/api/v1/hr/*` (employee, attendance, payroll and advance
forms; the API serves `/api/v1/employees/*`), `/api/v1/finance/bank-accounts`, `/suppliers`, `/customers` and bill approve,
and `/api/v1/inventory/transactions` (the API has `/inventory/items/:id/transaction`). These forms will error until the
routes or the web calls are aligned.

---

## Documentation

See `docs/`: system architecture, database schema, API specification, accounting rules, approval workflow,
security, backup and recovery, deployment runbook, test plan and the per-module specifications.
Some of these predate the Cloudflare move and still mention Supabase; `docs/GAP_REPORT.md` and
`docs/REPOSITORY_AUDIT.md` are out of date.

---

Private · HR Industries · All rights reserved
