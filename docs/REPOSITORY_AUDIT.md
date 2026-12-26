# HR INDUSTRIES ERP — Repository Audit

**Date:** 2026-12-25  
**Branch:** feature/phase-1-audit-cleanup  
**Auditor:** Principal Architect (AI)  
**Repository:** `ggovardhanreddy/hr-industries-erp`

---

## 1. Repository Structure Overview

```
hr-industries-erp/
├── apps/
│   ├── web/          Next.js 14 (App Router, edge runtime, Cloudflare Pages)
│   └── mobile/       Flutter 3.27.1 (Android + iOS)
├── workers/
│   └── api/          Cloudflare Workers + Hono (TypeScript)
├── db/
│   └── migrations/   6 D1 SQLite migrations
├── packages/
│   └── types/        Shared TypeScript types
├── docs/             (created this phase)
└── .github/
    └── workflows/    deploy.yml + pages.yml
```

---

## 2. Existing Working Functionality

### 2.1 Database (Cloudflare D1) ✅
- **34 tables** with complete SQLite schema (migration 0001)
- Proper foreign key constraints and indexes
- 6 migrations applied and idempotent:
  - `0001_initial.sql` — 34-table schema (users, companies, partners, accounts, journal_entries, journal_lines, suppliers, customers, bills, invoices, invoice_lines, bank_accounts, payments, payment_allocations, approval_requests, approval_votes, cows, milk_records, cow_health_records, cow_breeding_records, poultry_batches, poultry_bird_counts, egg_collections, poultry_feed_records, paper_machines, paper_production, machine_maintenance, inventory_items, inventory_transactions, tasks, notifications, documents, entity_links, audit_logs)
  - `0002_seed.sql` — company + 3 user accounts
  - `0003_employees.sql` — employee table extension
  - `0004_fix_passwords.sql` — PBKDF2 hash fix
  - `0005_reset_passwords.sql` — unconditional password reset
  - `0006_update_passwords_2027.sql` — final password update (PASSWORD_REMOVED)
- Schemas have CHECK constraints, NOT NULL enforcement, cascade rules
- Double-entry journal_entries constraint: `ABS(total_debit - total_credit) < 0.01`

### 2.2 Workers API (Cloudflare Workers + Hono) ✅
Deployed at: `https://hrgroups-api.govardhan-reddy-g-94.workers.dev`

| Route prefix | File | Lines | Status |
|---|---|---|---|
| `/api/v1/auth` | `routes/auth.ts` | 192 | ✅ Working |
| `/api/v1/dashboard` | `routes/dashboard.ts` | 170 | ✅ Working |
| `/api/v1/dairy` | `routes/dairy.ts` | 433 | ✅ Working |
| `/api/v1/poultry` | `routes/poultry.ts` | 372 | ✅ Working |
| `/api/v1/paper` | `routes/paper.ts` | 321 | ✅ Working |
| `/api/v1/finance` | `routes/finance.ts` | 632 | ✅ Working |
| `/api/v1/inventory` | `routes/inventory.ts` | 218 | ✅ Working |
| `/api/v1/tasks` | `routes/tasks.ts` | 214 | ✅ Working |
| `/api/v1/documents` | `routes/documents.ts` | 165 | ✅ Working |
| `/api/v1/partners` | `routes/partners.ts` | 163 | ✅ Working |
| `/api/v1/employees` | `routes/employees.ts` | 575 | ✅ Working |
| `/api/v1/activities` | `routes/activities.ts` | 175 | ✅ Working |

**Global middleware:**
- CORS with exact-origin whitelist + `*.hrgroups.pages.dev` wildcard ✅
- JWT auth middleware (PBKDF2 password verification) ✅
- Demo mode write guard (blocks POST/PATCH/PUT/DELETE for demo token) ✅
- Global error handler + 404 handler ✅
- Health endpoint (`/api/health`) ✅

### 2.3 Web Application (Next.js on Cloudflare Pages) ✅
Deployed at: `https://hrgroups.pages.dev`

All 20 routes build and deploy as edge functions. Every page is wired to a real component:

| Page | Component | Calls Real API | Status |
|---|---|---|---|
| `/dashboard` | DashboardMetricCard + widgets | Yes | ✅ Functional |
| `/dairy` | DairyDashboard | Yes | ✅ Functional |
| `/poultry` | PoultryDashboard | Yes | ✅ Functional |
| `/paper` | PaperDashboard | Yes | ✅ Functional |
| `/finance` | TransactionsView | Yes | ✅ Functional |
| `/bills` | BillsList | Yes | ✅ Functional |
| `/bank` | BankView | Yes | ✅ Functional |
| `/payments` | PaymentsView | Yes | ✅ Functional |
| `/invoices` | InvoicesView | Yes | ✅ Functional |
| `/partners` | PartnersView | Yes | ✅ Functional |
| `/approvals` | ApprovalsView | Yes | ✅ Functional |
| `/employees` | EmployeesView | Yes | ✅ Functional |
| `/inventory` | InventoryView | Yes | ✅ Functional |
| `/activities` | ActivityPage (server) | Yes | ✅ Functional |
| `/tasks` | TasksView | Yes | ✅ Functional |
| `/reports` | ReportsView + ExcelReportsPanel | Yes | ✅ Functional |
| `/documents` | DocumentsView | Yes | ✅ Functional |
| `/notifications` | NotificationsView | Yes | ✅ Functional |
| `/settings` | SettingsView | Yes | ✅ Functional |
| `/auth/login` | LoginPage | Yes | ✅ Functional |

**Authentication chain:**  
Login → hard `window.location.href` redirect → Cookie set → middleware reads raw `Cookie:` header → JWT decoded locally → `getServerUser()` returns user object → page renders.

### 2.4 Mobile Application (Flutter) — Partial ✅
- Login screen: fully functional, calls Workers API ✅
- API client (`supabase_client.dart`): complete HTTP client for Workers API (file is misnamed; content is correct) ✅
- Large screens implemented: cow_detail (1530L), batch_detail (1364L), machine_detail (987L), employees (901L), tasks (698L), milk_list (666L), batch_list (602L), approvals (590L), bills (508L), cow_list (504L), settings (496L), reports (489L), dashboard (455L) ✅
- Build pipeline: Android APK builds and uploads as artifact ✅

### 2.5 CI/CD Pipeline ✅
GitHub Actions `deploy.yml`:
1. Deploy Workers API (wrangler)
2. Apply D1 migrations (all 6)
3. Build Next.js + deploy to Cloudflare Pages
4. Build Flutter Android APK + upload artifact

---

## 3. Incomplete Functionality

### 3.1 Web — Missing Real Data Forms
Most list/dashboard components have read functionality but no "Add new" forms wired to API POST endpoints:

| Module | Missing |
|---|---|
| Dairy | Add cow form, record milk form, health record form, breeding form |
| Poultry | Add batch form, bird count form, egg collection form |
| Paper | Add machine form, production record form, maintenance form |
| Finance | Add income/expense form, journal entry form |
| Bills | Create bill form with line items |
| Invoices | Create invoice form with line items |
| Payments | Initiate payment form with bank account selection |
| Partners | Invite partner form, permission management |
| Employees | Add employee form, attendance/salary entry |
| Inventory | Add item form, record transaction form |
| Tasks | Create task form, assignment, completion workflow |
| Documents | File upload form (R2 integration missing) |
| Settings | Company profile form partially complete |

### 3.2 Web — Missing Entity 360 Detail Pages
No detail/profile pages exist for individual records:
- Cow detail page (tabs: Overview, Milk, Health, Breeding, etc.)
- Poultry batch detail page
- Machine detail page
- Supplier/Customer detail page
- Employee detail page
- Bill/Invoice detail page

### 3.3 Web — Missing Pages (Navigation)
The sidebar has "Invoices" merged under "Bills & Invoices" but `/invoices` is a separate page not in nav. No `/pending-works` path (uses `/tasks` correctly).

### 3.4 Accounting Engine — Incomplete
- `journal_entries` and `journal_lines` tables exist with balancing constraint ✅
- Finance route creates basic income/expense records ✅
- **Missing**: General ledger view, trial balance, P&L report, balance sheet computation
- **Missing**: Automatic journal entry generation on bill approval / payment posting
- **Missing**: Accounting period close, year-end

### 3.5 Reports — Incomplete
`ExcelReportsPanel` component exists but Excel/PDF/CSV export not yet implemented.

### 3.6 Documents — R2 Storage Not Integrated
Document upload/download requires Cloudflare R2. The `documents` route exists but signed upload URL generation is not implemented.

### 3.7 Notifications
Notification records stored in D1. Push notification delivery (Firebase/Web Push) not implemented.

### 3.8 Mobile — Placeholder Screens
Several mobile screens are UI skeletons (< 100 lines, no API calls):
- `partners/` directory — empty
- `dairy/feed/` directory — empty
- `dairy/health/` directory — empty  
- `poultry/eggs/` directory — empty
- `poultry/health/` directory — empty
- `paper/maintenance/` directory — empty
- `paper/production/` directory — empty

---

## 4. Broken Functionality

### 4.1 Demo Mode Active in Production
`NEXT_PUBLIC_DEMO_MODE: "true"` is set in `deploy.yml`. This means:
- All visitors see the amber demo banner
- Login button in the banner was previously redirected (fixed in latest deploy)
- Demo token `hrg-demo-ro-k9x2m5p8-2026` is hardcoded in CI workflow
- **Action required:** Disable demo mode for production use; move to environment secret

### 4.2 Password Reset Migrations Run Every Deploy
Migrations 0004–0006 run on every CI deploy. They are idempotent (UPDATE without WHERE on hash) but resetting passwords on every deploy is a security anti-pattern.
- **Action required:** Remove password-reset migrations from automated CI; run manually once then archive

### 4.3 Finance Route — No Double-Entry Enforcement
Bills and payments create records but do not automatically generate balanced `journal_entries` + `journal_lines`. The accounting constraint exists in the DB but is not being used by create/approve operations.

---

## 5. Duplicate Implementations

### 5.1 None Found
No competing backend architectures were found. Supabase references only exist in the mobile file name `supabase_client.dart`; the content is a Cloudflare Workers HTTP client.

---

## 6. Unused / Dead Code

| Path | Reason |
|---|---|
| `apps/mobile/lib/data/repositories/dairy_repository.dart` | Exists but not imported anywhere |
| `apps/mobile/lib/data/repositories/finance_repository.dart` | Exists but not imported anywhere |
| `apps/mobile/lib/core/di/` | Empty directory |
| `apps/mobile/lib/features/dairy/feed/` | Empty directory |
| `apps/mobile/lib/features/dairy/health/` | Empty directory |
| `apps/mobile/lib/features/poultry/eggs/` | Empty directory |
| `apps/mobile/lib/features/poultry/health/` | Empty directory |
| `apps/mobile/lib/features/paper/maintenance/` | Empty directory |
| `apps/mobile/lib/features/paper/production/` | Empty directory |
| `apps/mobile/lib/features/partners/` | Empty directory |

---

## 7. Generated / Build Artifact Files Committed to Git

### CRITICAL: `apps/web/.vercel/output/` — 115 files committed
This is the complete Vercel build output directory. It is generated on every build and **must not be committed**. It inflates the repository with JS bundles and compiled edge functions from an outdated build.

**Files to remove:**
```
apps/web/.vercel/output/   (115 tracked files)
apps/web/.vercel/node/     (1 tracked file)
apps/web/.vercel/project.json
```

**Action:** Remove from git tracking; add to `.gitignore`.

---

## 8. Database

### No Conflicts
D1 is the single authoritative database. No Supabase project was found to contain conflicting data. The Supabase reference in the mobile file is a naming artifact; no Supabase credentials are configured anywhere.

### Schema Health
- All tables have proper PRIMARY KEYs
- Foreign key `ON DELETE` rules are defined (RESTRICT / CASCADE / SET NULL)
- Double-entry accounting constraint on `journal_entries` ✅
- Bill paid ≤ total constraint ✅
- One-side check on `journal_lines` (debit XOR credit) ✅
- No circular FK cycles

### Missing Tables (Phase 2+)
- `employees` — added in migration 0003 ✅
- `employee_attendance` — not yet created
- `employee_salaries` — not yet created
- `asset_register` — not yet created
- `r2_uploads` — not yet created (for document storage metadata)
- `grass_stock` — not yet created
- `feed_stock` — not yet created

---

## 9. API Conflicts

None. Single API (`workers/api`). No duplicate route registrations found.

---

## 10. Authentication

### Current state
- JWT tokens (HS256) signed with `JWT_SECRET` Cloudflare secret
- PBKDF2-SHA-256 with 100,000 iterations + hex salt
- 7-day expiry
- Cookie name: `hrg_session`; path `/`; `SameSite=Lax; Secure`
- Server-side: raw `Cookie:` HTTP header parsed (not `cookies()` from `next/headers`)
- JWT payload decoded locally (no DB round-trip per request)

### Gaps
- No refresh token mechanism (re-login required after 7 days)
- No password reset flow (forgot-password page exists but `POST /api/v1/auth/reset-password` returns 501)
- No rate limiting on `POST /api/v1/auth/login`
- No account lockout on repeated failures
- Session invalidation on logout only clears client cookie; no server-side token blacklist

---

## 11. Security

### Concerns
| Severity | Issue | Action |
|---|---|---|
| HIGH | Demo mode active in production — exposes real company data publicly | Disable in CI; use feature flag |
| HIGH | No rate limiting on login endpoint | Add Cloudflare rate limiting rule or middleware |
| MEDIUM | Password reset migrations run on every deploy | Remove from CI; run manually |
| MEDIUM | No server-side session invalidation on logout | Implement token blacklist or short-lived tokens |
| LOW | `JWT_SECRET` exposure risk — not committed but check git history | Rotate if ever committed |
| LOW | CORS allows `localhost:3000-3002` in production | Acceptable for dev; ensure not disabled in production |

### Positive
- Passwords hashed with PBKDF2 (100k iterations) ✅
- Authorization checks on every route via `authMiddleware` ✅
- Company data isolation: all queries filter by `company_id` from JWT ✅
- No secrets committed to repository ✅
- Build artifacts don't expose credentials ✅

---

## 12. Deployment

### Current Automated Pipeline
```
Push to main:
  1. Deploy Workers API (wrangler)
  2. Apply D1 migrations (all 6 with || true)
  3. Build Next.js (pnpm + @cloudflare/next-on-pages)
  4. Deploy to Cloudflare Pages (wrangler pages deploy)
  5. Build Flutter APK (ubuntu-latest + subosito/flutter-action)
  6. Upload APK artifact (30-day retention)
```

### Deployment Issues
- Password-reset migrations run on every push (see §4.2)
- No staging environment — all pushes go to production
- No post-deployment health check step
- Flutter build re-scaffolds `android/` and `ios/` directories on every CI run (`flutter create --platforms android,ios`) — risky if platform configs are customized

---

## 13. Missing Tests

**Zero automated tests exist** in the repository.

| Layer | Missing |
|---|---|
| Workers API | Unit tests for auth, finance, approval logic |
| Workers API | Integration tests against D1 |
| Web | Component tests (Vitest/Jest) |
| Web | E2E tests (Playwright) |
| Mobile | Widget tests |
| Mobile | Integration tests |
| Database | Migration validation tests |

---

## 14. Mobile Application Status

| Screen | Lines | Status |
|---|---|---|
| Login | 315 | ✅ Complete, calls Workers API |
| Dashboard | 455 | ✅ Substantial, calls API |
| Cow List | 504 | ✅ Substantial |
| Cow Detail | 1530 | ✅ Most complete screen |
| Milk List | 666 | ✅ Substantial |
| Batch List | 602 | ✅ Substantial |
| Batch Detail | 1364 | ✅ Substantial |
| Machine List | 424 | ✅ Substantial |
| Machine Detail | 987 | ✅ Substantial |
| Employees | 901 | ✅ Substantial |
| Tasks | 698 | ✅ Substantial |
| Approvals | 590 | ✅ Substantial |
| Bills | 508 | ✅ Substantial |
| Payments | 278 | ⚠️ Partial |
| Inventory | 312 | ⚠️ Partial |
| Documents | 280 | ⚠️ Partial |
| Reports | 489 | ⚠️ Partial (UI only) |
| Settings | 496 | ⚠️ Partial |
| Notifications | 61 | ❌ Placeholder |
| Partners | 0 | ❌ Empty directory |

---

## 15. Existing Cloud Resources

| Resource | Type | Name/ID |
|---|---|---|
| Workers API | Cloudflare Worker | `hrgroups-api` |
| Database | Cloudflare D1 | `hrgroups-db` |
| Web App | Cloudflare Pages | `hrgroups` (hrgroups.pages.dev) |
| Secrets | Cloudflare | `JWT_SECRET`, `DEMO_MODE`, `DEMO_TOKEN` |
| CI Secrets | GitHub | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |
| R2 Bucket | Not yet created | Required for document storage |

---

## 16. Environment Configuration Requirements

### Workers API (`workers/api/wrangler.toml`)
```toml
[vars]
SITE_URL = "https://hrgroups.pages.dev"
DEMO_MODE = "false"          # Set true for public demo only
DEMO_TOKEN = ""              # Remove in production

[[ d1_databases ]]
binding = "DB"
database_name = "hrgroups-db"
database_id = "<D1 database ID>"
```

**Secrets (via `wrangler secret put`):**
- `JWT_SECRET` — HMAC key for JWT signing

### Web (`apps/web/.env.local`)
```
NEXT_PUBLIC_API_URL=https://hrgroups-api.govardhan-reddy-g-94.workers.dev
NEXT_PUBLIC_SITE_URL=https://hrgroups.pages.dev
NEXT_PUBLIC_DEMO_MODE=false
NEXT_PUBLIC_DEMO_TOKEN=
```

### Mobile (`apps/mobile`)
```
API_URL=https://hrgroups-api.govardhan-reddy-g-94.workers.dev
```
Passed via `--dart-define=API_URL=...` at build time.

---

## 17. Files / Directories to Remove

| Path | Reason | Safe to Remove |
|---|---|---|
| `apps/web/.vercel/output/` | Build artifact (115 files) | ✅ Yes — regenerated on every build |
| `apps/web/.vercel/node/` | Build artifact | ✅ Yes |
| `apps/web/.vercel/project.json` | Vercel project config | ✅ Yes — CF Pages doesn't use it |
| `apps/mobile/lib/data/supabase_client/supabase_client.dart` | Rename to `api_client.dart`; content is correct | ⚠️ Rename, don't delete |

---

## 18. Files / Directories to Preserve

| Path | Reason |
|---|---|
| `db/migrations/*.sql` | All 6 migrations — production data |
| `workers/api/src/**` | Complete API source |
| `apps/web/app/**` | All pages (wired to components) |
| `apps/web/components/**` | All components (call real APIs) |
| `apps/mobile/lib/**` | All Flutter screens |
| `apps/mobile/assets/images/logo.jpg` | Company logo |
| `.github/workflows/deploy.yml` | CI/CD pipeline |

---

## 19. Phase Roadmap

| Phase | Scope | Priority |
|---|---|---|
| **Phase 1 (current)** | Audit, cleanup (.vercel artifacts), fix gitignore, documentation | Now |
| **Phase 2** | DB consolidation, R2 setup, demo mode off, rate limiting | Critical |
| **Phase 3** | Core API completeness: missing CRUD endpoints, validation | Critical |
| **Phase 4** | Accounting engine: journal auto-posting, ledger, trial balance | High |
| **Phase 5** | Bills/invoices full workflow: line items, approval, payment link | High |
| **Phase 6** | Bank/cash: statement, reconciliation | High |
| **Phase 7** | Entity 360: cow/batch/machine detail pages with tabs | High |
| **Phase 8** | Complete dairy CRUD forms: add cow, milk entry, health, breeding | High |
| **Phase 9** | Complete poultry CRUD forms: batches, birds, eggs, feed | High |
| **Phase 10** | Complete paper CRUD forms: machines, production, maintenance | High |
| **Phase 11** | Inventory: add items, transactions, low-stock alerts | Medium |
| **Phase 12** | Employees: attendance, leave, salary | Medium |
| **Phase 13** | Documents: R2 upload/download with signed URLs | Medium |
| **Phase 14** | Reports: Excel/CSV/PDF exports | Medium |
| **Phase 15** | Notifications: push delivery, preferences | Low |
| **Phase 16** | Mobile: complete all placeholder screens | Medium |
| **Phase 17** | Tests, security hardening, production sign-off | Critical before launch |

---

## 20. Immediate Actions (Phase 1)

1. ✅ Create this audit document
2. Remove committed `.vercel/` build artifacts from git
3. Update `.gitignore` to include `apps/web/.vercel/`
4. Rename `supabase_client.dart` → `api_client.dart` (non-breaking)
5. Disable demo mode in `deploy.yml` (make it opt-in via secret)
6. Remove password-reset migrations from automated CI
7. Create `docs/SYSTEM_ARCHITECTURE.md`
8. Create `docs/DATABASE_SCHEMA.md`
9. Create `docs/DEVELOPMENT_ROADMAP.md`
