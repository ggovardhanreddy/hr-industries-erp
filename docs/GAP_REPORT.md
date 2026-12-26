# HR INDUSTRIES ERP — Phase 1 Gap Report
*Generated: 2026-12-25 | Auditor: Auto*

---

## 1. What Exists and Works

### Infrastructure
- ✅ Cloudflare Workers API (Hono v4) deployed at `hrgroups-api.govardhan-reddy-g-94.workers.dev`
- ✅ Cloudflare Pages (Next.js 14) deployed at `hrgroups.pages.dev`
- ✅ Cloudflare D1 database (`hrgroups-db` / `d056876a-733b-41df-83e8-eec0058c79bd`)
- ✅ Cloudflare R2 bucket (`hrgroups-storage`) configured in wrangler.toml
- ✅ Cloudflare KV (`SESSIONS` namespace) configured
- ✅ GitHub Actions CI/CD with 4 jobs: Workers deploy, DB migrations, Pages build, Android APK
- ✅ JWT HS256 auth (7-day tokens, PBKDF2-SHA256 passwords)
- ✅ Demo mode completely removed from all files

### Database (34 tables in D1)
- ✅ `users`, `companies`, `partners` — auth and multi-tenancy
- ✅ `audit_logs` — audit trail backbone
- ✅ `accounts`, `journal_entries`, `journal_lines` — double-entry accounting
- ✅ `suppliers`, `customers` — business partners
- ✅ `cows` — basic cow master (missing: gender, additional_photos, health_status, breeding_status, QR)
- ✅ `milk_records` — morning/evening/rejected/fat/snf (missing: afternoon session, verification)
- ✅ `cow_health_records` — exam/vaccination/treatment/surgery/deworming
- ✅ `cow_breeding_records` — heat/insemination/pregnancy_check/calving/abortion
- ✅ `employees`, `attendance`, `salary_payments`, `employee_advances` — full HR schema
- ✅ `bills`, `invoice_lines`, `invoices`, `payments`, `payment_allocations` — AP/AR
- ✅ `bank_accounts` — cash/bank accounts
- ✅ `inventory_items`, `inventory_transactions` — generic inventory
- ✅ `tasks` — task management
- ✅ `documents` — document metadata
- ✅ `notifications` — notification records
- ✅ `approval_requests`, `approval_votes` — workflow approvals
- ✅ `entity_links` — cross-entity relationships
- ✅ `poultry_batches`, `poultry_bird_counts`, `poultry_feed_records`, `egg_collections` — Poultry
- ✅ `paper_machines`, `paper_production`, `machine_maintenance` — Paper

### API Routes (Workers)
- ✅ `/api/v1/auth` — login, logout, me, change-password
- ✅ `/api/v1/dairy/cows` — full CRUD + milk, health, breeding sub-routes
- ✅ `/api/v1/dairy/milk/today`, `/milk/summary` — aggregation
- ✅ `/api/v1/finance` — bills, invoices, payments, bank, suppliers, customers, transactions
- ✅ `/api/v1/hr` — employees, attendance, payroll, advances
- ✅ `/api/v1/inventory` — items, transactions
- ✅ `/api/v1/tasks` — CRUD + complete action
- ✅ `/api/v1/poultry` — batches, birds, eggs, feed
- ✅ `/api/v1/paper` — machines, production, maintenance
- ✅ `/api/v1/partners`, `/api/v1/documents`, `/api/v1/activities`

### Web App Pages
- ✅ All auth pages (login, forgot-password)
- ✅ Dashboard with metric cards, revenue/expense chart, pending approvals
- ✅ Dairy list page with Add Cow, Record Milk modals
- ✅ Cow 360 detail page (4 tabs: Overview, Milk, Health, Breeding) — NEEDS EXPANSION
- ✅ Poultry: batch list, batch detail with Eggs/Birds/Feed
- ✅ Paper: machine list, machine detail with Production/Maintenance
- ✅ Finance: bills, invoices, payments, bank, suppliers, customers, transactions
- ✅ HR: employees with Add/Attendance/Payroll modals
- ✅ Tasks: board with CreateTask
- ✅ Inventory: items with Add/RecordStock
- ✅ All CRUD modals for every existing module

### Mobile App (Flutter 3.27.1)
- ✅ Authentication (login screen)
- ✅ Dashboard screen
- ✅ Cow list + cow detail screens
- ✅ Milk list screen
- ✅ Finance screens (bills, payments, approvals)
- ✅ Poultry and Paper screens
- ✅ Shared theme and routing

---

## 2. Existing But Incomplete

| Component | Issue |
|---|---|
| Cow 360 profile | Only 4 tabs; missing Calves, Medicines, Feed, Breeding (full), Activities, Cleaning, Expenses, Documents, History |
| `cows` table | Missing: `gender`, `additional_photos`, `health_status`, `breeding_status`, `qr_code`, `mother_id`, `is_calf` |
| `milk_records` | Missing: `afternoon_qty`, `collector_id`, `verification_status` |
| Dashboard | Shows ERP summary across all industries; needs dairy-specific milk dashboard |
| Mobile app | Most screens are basic; no camera upload, no QR scanner, no offline sync |
| Documents | R2 bucket configured but no upload endpoint or UI |
| Reports | Stub components exist; no actual generated Excel/PDF/CSV |
| Notifications | Table exists, notifications stored but no delivery mechanism |
| Activities | Generic task system; no dairy-specific activity templates |

---

## 3. Broken or Unsafe

| Issue | Location | Severity |
|---|---|---|
| `supabase/` folder exists | Root `/supabase/` | Medium — dead code, Supabase Edge Functions reference old schema |
| `apps/web/lib/supabase/` exists | Stubbed out as `export {}` | Low — harmless but should be deleted |
| `apps/web/components/shared/DemoBanner.tsx` exists | Still in codebase | Low — no longer imported anywhere |
| No rate limiting on login | `/api/v1/auth/login` | High — brute force possible |
| No CSRF protection | Workers API | Medium — JWT in cookie, same-site helps |
| `milk_records` allows duplicate for same cow+date | No UNIQUE constraint | Medium — data integrity risk |
| `medicine_administrations` not yet present | 0007 migration needed | Critical — medicine tracking impossible |
| R2 upload endpoint missing | No `/api/v1/documents/upload` | High — cannot upload photos |

---

## 4. Missing (Must Build)

### Database (Migration 0007 — created and deployed)
- ✅ `calves` — dedicated calf management table
- ✅ `calf_weights` — growth tracking
- ✅ `calf_milk_feeding` — milk given to calves
- ✅ `medicine_items` — medicine master
- ✅ `medicine_batches` — purchase batches with expiry
- ✅ `prescriptions` + `prescription_items` — vet authorisation
- ✅ `medicine_administrations` — immutable administration ledger
- ✅ `feed_items` — feed categories master
- ✅ `feed_transactions` — stock in/out ledger
- ✅ `feed_distribution` — cow/calf/shed-wise distribution
- ✅ `cleaning_tasks` — recurring schedule definitions
- ✅ `cleaning_logs` — actual completion records
- ✅ `dung_collections` — daily collection records
- ✅ `dung_sales` — manure revenue
- ✅ `water_facility_logs` — water/facility tracking

### API Endpoints (In Progress — agents running)
- 🔄 `/api/v1/dairy/calves` — CRUD + weights + feeding + health
- 🔄 `/api/v1/medicines` — items, batches, prescriptions, administrations
- 🔄 `/api/v1/feed` — items, transactions, distribution
- 🔄 `/api/v1/cleaning` — tasks, logs
- 🔄 `/api/v1/dung` — collections, sales
- ❌ `/api/v1/documents/upload` — R2 multipart upload
- ❌ `/api/v1/dairy/cows/:id/qr` — QR code data

### Web Pages (In Progress — agents running)
- 🔄 Public marketing website (/, /about, /farm, /operations, /contact)
- 🔄 Cow 360 profile expanded to 12 tabs
- 🔄 Calves list + calf detail pages
- 🔄 `/medicines` — medicine inventory, prescriptions
- 🔄 `/feed` — feed stock, purchases, distribution
- 🔄 `/cleaning` — task schedules, today's status, history
- 🔄 `/dung` — collections, sales, summary
- ❌ Milk dashboard (daily/cow-wise overview)
- ❌ QR code display + print for each cow
- ❌ R2 photo upload in cow profile

### Mobile App
- ❌ Camera capture for cow photos
- ❌ QR code scanner
- ❌ Offline drafts with sync
- ❌ Push notifications
- ❌ Calves screens
- ❌ Medicine administration screens
- ❌ Feed distribution screens
- ❌ Cleaning task screens
- ❌ Dung recording screens
- ❌ Quick milk entry from QR scan

### Reports
- ❌ Daily milk summary (PDF/Excel)
- ❌ Cow-wise milk report
- ❌ Medicine usage report
- ❌ Feed consumption report
- ❌ Calf register
- ❌ Cleaning register
- ❌ Dung register
- ❌ Worker attendance sheet
- ❌ Farm income/expense summary

---

## 5. Requires Modification

| File | Required Change |
|---|---|
| `apps/web/app/page.tsx` | Replace redirect with public marketing homepage |
| `apps/web/middleware.ts` | Allow public routes without auth |
| `apps/web/components/dairy/DairyDashboard.tsx` | Add calves section |
| `apps/web/components/layout/AppSidebar.tsx` | Add Medicines, Feed, Cleaning, Dung nav links |
| `.github/workflows/deploy.yml` | Add migration 0007 (done), add R2 photo upload env |
| `workers/api/src/index.ts` | Register 5 new route modules |
| `workers/api/wrangler.toml` | Verify R2 and KV bindings are correct |

---

## 6. Priority Order for Remaining Work

### Immediate (This Sprint)
1. ✅ Migration 0007 applied to production
2. 🔄 New API routes (calves, medicines, feed, cleaning, dung)
3. 🔄 Public marketing website
4. 🔄 Cow 360 → 12 tabs
5. 🔄 Calves management UI
6. 🔄 Medicine, Feed, Cleaning, Dung UI pages

### Next Sprint
7. R2 photo upload endpoint + cow photo UI
8. QR code generation and display
9. Milk dashboard (daily totals, cow-wise comparison)
10. Rate limiting on login

### Later Sprints
11. Mobile app: camera, QR, calves, medicine, feed, cleaning screens
12. Push notifications
13. Excel/PDF/CSV reports
14. Real-time sync (SSE or polling)
15. Offline drafts with conflict resolution

---

## 7. Architecture Assessment

**Strengths:**
- D1 + Workers is correct for this scale — single global DB, edge API
- JWT auth with PBKDF2 passwords is secure
- R2 is configured and ready for photo storage
- CI/CD is well-structured

**Risks:**
- D1 SQLite has 1GB storage limit — adequate for 10 years at this scale
- Workers 10ms CPU limit — complex reports may need streaming
- No staging environment — all changes go directly to production

**Recommendations:**
- Add `--env staging` wrangler environment for safe testing
- Add rate limiting via KV (already bound) on login route
- Add unique constraint on `milk_records(company_id, cow_id, collection_date)` to prevent duplicates
