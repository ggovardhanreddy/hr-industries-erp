# HR INDUSTRIES ERP — System Architecture

**Version:** 1.0  
**Date:** 2026-12-25

---

## 1. Platform Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        End Users                                 │
│         Web Browsers          Android / iOS Mobile               │
└──────────────┬────────────────────────┬────────────────────────-┘
               │                        │
               ▼                        ▼
┌──────────────────────┐    ┌─────────────────────────┐
│  Cloudflare Pages    │    │  Flutter App (APK/IPA)  │
│  hrgroups.pages.dev  │    │  Direct HTTP to API      │
│  Next.js 14          │    │                          │
│  Edge Runtime        │    └─────────────┬────────────┘
└──────────┬───────────┘                  │
           │  HTTPS                        │  HTTPS + Bearer JWT
           ▼                              ▼
┌────────────────────────────────────────────────────────────────-┐
│               Cloudflare Workers API                             │
│   hrgroups-api.govardhan-reddy-g-94.workers.dev                  │
│                                                                   │
│   Framework: Hono v4 (TypeScript)                                │
│   Routes: /api/v1/{auth,dashboard,dairy,poultry,paper,finance,   │
│            inventory,tasks,documents,partners,employees,          │
│            activities}                                            │
│                                                                   │
│   Middleware: CORS → Demo Guard → Auth (JWT) → Route Handler     │
└──────────┬────────────────────────────────────────-──────────────┘
           │  D1 Binding                           │  R2 Binding (Phase 2)
           ▼                                       ▼
┌──────────────────────┐             ┌──────────────────────────┐
│  Cloudflare D1       │             │  Cloudflare R2            │
│  hrgroups-db         │             │  Document/Image Storage   │
│  SQLite (34 tables)  │             │  Signed URLs              │
└──────────────────────┘             └──────────────────────────┘
```

---

## 2. Technology Stack

| Layer | Technology | Version | Deployment |
|---|---|---|---|
| Web Frontend | Next.js App Router | 14 | Cloudflare Pages |
| Web Runtime | `@cloudflare/next-on-pages` | 1.x | Edge functions |
| Mobile | Flutter | 3.27.1 | APK/IPA |
| API | Cloudflare Workers + Hono | v4 | Wrangler deploy |
| Database | Cloudflare D1 (SQLite) | — | Managed |
| Storage | Cloudflare R2 | — | Managed (Phase 2) |
| Auth | Custom JWT (HS256) | — | Built-in |
| CI/CD | GitHub Actions | — | Auto on main |
| State (web) | TanStack Query v5 | — | Client-side |
| Styling | Tailwind CSS v3 | — | Build-time |
| Icons | Lucide React | — | Bundle |
| Mobile state | Flutter Riverpod v2 | — | Runtime |
| Mobile nav | go_router | 14.x | Runtime |

---

## 3. Authentication Flow

```
1. POST /api/v1/auth/login
   { email, password }
   → Verify PBKDF2-SHA256 (100,000 iterations)
   → Sign JWT { sub: userId, email, role, company_id, exp: +7d }
   → Return { token, user }

2. Web: document.cookie = "hrg_session=<token>; Secure; SameSite=Lax"
   Web: window.location.href = "/dashboard"  (hard redirect)

3. Next.js middleware (apps/web/lib/api/middleware.ts):
   → Parse raw Cookie: header string (not next/headers cookies())
   → Inject x-auth-token header for downstream pages
   → Redirect /auth/* if already authenticated

4. Server Component (getServerUser()):
   → Read x-auth-token from headers() or parse Cookie: header
   → Decode JWT payload locally (no DB round-trip)
   → Return user object from payload

5. API calls (apps/web/lib/api/server.ts → serverApi()):
   → Attach "Authorization: Bearer <token>" header
   → Workers authMiddleware verifies JWT signature + expiry
   → c.set('user', payload) for route handlers
```

---

## 4. Data Model — Module Relationships

```
Company
  └── Partners (users with roles: owner / partner)
  └── Suppliers
  └── Customers
  └── BankAccounts
  └── Accounts (Chart of Accounts)

Dairy Module:
  Cow → MilkRecords
      → HealthRecords
      → BreedingRecords
  Cow ← Supplier (seller)

Poultry Module:
  PoultryBatch → BirdCounts
               → EggCollections
               → FeedRecords
  PoultryBatch ← Supplier

Paper Module:
  PaperMachine → PaperProduction
              → Maintenance

Finance Module:
  Bill → Supplier, InvoiceLines, Payments
  Invoice → Customer, InvoiceLines, Payments
  Payment → BankAccount, ApprovalRequest → ApprovalVotes
  JournalEntry → JournalLines → Accounts

Cross-cutting:
  Tasks → any entity
  Documents → any entity
  Notifications → Partners
  AuditLogs → any table
  InventoryItems → InventoryTransactions
  EntityLinks → any source/target pair
```

---

## 5. API Design Principles

1. **All routes require auth** (`authMiddleware` applied to every route group)
2. **Company isolation** — every query filters by `user.company_id` from JWT
3. **Zod validation** — all POST/PATCH bodies parsed and validated
4. **Soft deletes** — `deleted_at IS NULL` guards on sensitive entities (cows, batches, machines)
5. **Consistent response shape**:
   ```json
   { "success": true, "data": [...], "count": N }
   { "success": false, "error": "message" }
   ```
6. **No fake data** — all responses come from D1
7. **Demo mode** — global write guard checks raw Bearer token before authMiddleware

---

## 6. Web Application Structure

```
apps/web/
  app/
    (app)/           ← Authenticated ERP layout group
      layout.tsx     ← Auth check, AppSidebar, AppHeader
      dashboard/
      dairy/
      poultry/
      paper/
      finance/
      bills/
      bank/
      payments/
      invoices/
      partners/
      approvals/
      employees/
      inventory/
      activities/
      tasks/
      reports/
      documents/
      notifications/
      settings/
    auth/
      login/
      forgot-password/
    api/
      clear-session/
    page.tsx          ← Public home / redirect
  components/
    layout/           AppSidebar, AppHeader
    dashboard/        DashboardMetricCard, IndustrySummaryCard, widgets
    dairy/            DairyDashboard
    poultry/          PoultryDashboard
    paper/            PaperDashboard
    finance/          BillsList, InvoicesView, BankView, PaymentsView, ApprovalsView, TransactionsView
    employees/        EmployeesView
    inventory/        InventoryView
    tasks/            TasksView
    documents/        DocumentsView
    notifications/    NotificationsView
    partners/         PartnersView
    reports/          ReportsView, ExcelReportsPanel, PrintableReport
    settings/         SettingsView
    shared/           QueryProvider, DemoBanner
  lib/
    api/
      middleware.ts   ← Next.js middleware (auth, demo mode)
      server.ts       ← getServerUser(), serverApi(), getToken()
    demo.ts           ← IS_DEMO, DEMO_TOKEN, DEMO_USER constants
    utils.ts          ← cn() utility
```

---

## 7. Mobile Application Structure

```
apps/mobile/
  lib/
    main.dart                    ← App entry, provider scope, router init
    core/
      config/app_config.dart     ← API URL constant
      routing/app_router.dart    ← go_router routes
    data/
      supabase_client/
        api_client.dart          ← HRGroupsApiClient (HTTP + SharedPreferences)
      local_storage/
        offline_sync.dart        ← Offline draft queue
      repositories/
        dairy_repository.dart    ← Dairy API calls
        finance_repository.dart  ← Finance API calls
    features/
      auth/                      Login, ForgotPassword
      dashboard/                 DashboardScreen
      dairy/cows/                CowListScreen, CowDetailScreen
      dairy/milk/                MilkListScreen
      poultry/batches/           BatchListScreen, BatchDetailScreen
      paper/machines/            MachineListScreen, MachineDetailScreen
      finance/bills/             BillsListScreen
      finance/payments/          PaymentsListScreen
      finance/approvals/         ApprovalsScreen
      employees/                 EmployeesScreen
      tasks/                     TasksScreen
      inventory/                 InventoryScreen
      documents/                 DocumentsScreen
      reports/                   ReportsScreen
      settings/                  SettingsScreen
      notifications/             NotificationsScreen
    shared/
      screens/main_scaffold.dart ← Bottom nav + drawer
      theme/app_theme.dart       ← Brand colors, Material 3 theme
```

---

## 8. Database Migration Strategy

Migrations live in `db/migrations/` and are applied by CI.

**Rules:**
- Schema migrations (CREATE TABLE, CREATE INDEX) → always idempotent via `CREATE TABLE IF NOT EXISTS`
- Seed migrations → use `INSERT OR IGNORE`
- Password/data migrations → run ONCE manually, then archive (not run by CI)
- New tables → new numbered file, e.g. `0007_r2_uploads.sql`
- Never DROP TABLE or DROP COLUMN in automated migrations
- Never DELETE records in automated migrations

**Current state:**
```
0001_initial.sql     — 34 tables, full schema          ← CI runs
0002_seed.sql        — company, users, accounts         ← CI runs
0003_employees.sql   — employee table                   ← CI runs
0004_fix_passwords.sql — one-time password fix          ← ARCHIVED (manual only)
0005_reset_passwords.sql — one-time password reset      ← ARCHIVED (manual only)
0006_update_passwords_2027.sql — final passwords        ← ARCHIVED (manual only)
```

---

## 9. Security Architecture

| Layer | Mechanism |
|---|---|
| Transport | HTTPS everywhere (Cloudflare terminates TLS) |
| Authentication | PBKDF2-SHA256 (100k iterations) + JWT HS256 |
| Authorization | Per-route `authMiddleware`, company_id from JWT |
| Session | 7-day JWT, `Secure; SameSite=Lax` cookie |
| Data isolation | All queries: `WHERE company_id = ?` from JWT |
| Write protection | Demo guard before authMiddleware |
| Input validation | Zod schemas on all POST/PATCH bodies |
| SQL injection | D1 parameterized queries only (`.bind(...)`) |
| Secrets | Cloudflare secrets + GitHub encrypted secrets |
| CORS | Explicit allowlist + `*.hrgroups.pages.dev` |

---

## 10. Deployment Architecture

```
GitHub Push to main
       │
       ├─► Workers API → wrangler deploy
       │
       ├─► D1 Migrations → wrangler d1 execute (0001–0003)
       │
       ├─► Next.js Build → @cloudflare/next-on-pages
       │        → wrangler pages deploy
       │        → Post-deploy health check
       │
       └─► Flutter APK → flutter build apk --release
                → GitHub artifact (30-day retention)
```

---

## 11. Planned Extensions (Phase 2+)

| Feature | Technology | Phase |
|---|---|---|
| Document storage | Cloudflare R2 + signed URLs | Phase 2 |
| Excel export | `xlsx` (SheetJS) on Workers | Phase 14 |
| PDF generation | `pdf-lib` or Puppeteer | Phase 14 |
| Push notifications | Firebase Cloud Messaging | Phase 15 |
| Rate limiting | Cloudflare rate limiting rules | Phase 2 |
| Session blacklist | D1 token_blacklist table | Phase 2 |
| Global search | D1 FTS5 or separate search index | Phase 6 |
| iOS build | macOS CI runner | Phase 16 |
