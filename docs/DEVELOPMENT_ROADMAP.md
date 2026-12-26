# HR INDUSTRIES ERP — Development Roadmap

**Last updated:** 2026-12-25  
**Current phase:** Phase 1 (Audit & Cleanup) — In Progress

---

## Phase Completion Legend
- ✅ Complete and deployed
- 🔄 In progress
- ⏳ Pending
- ❌ Blocked

---

## Phase 1 — Repository Audit, Cleanup & Documentation
**Status:** 🔄 In Progress  
**Branch:** `feature/phase-1-audit-cleanup`

| Task | Status |
|---|---|
| Produce `docs/REPOSITORY_AUDIT.md` | ✅ |
| Remove committed `.vercel/output/` build artifacts (115 files) | ✅ |
| Update `.gitignore` to include `apps/web/.vercel/` | ✅ |
| Rename `supabase_client.dart` → `api_client.dart` | ✅ |
| Update all Dart imports for renamed file | ✅ |
| Remove password-reset migrations from automated CI | ✅ |
| Move demo mode to GitHub secret (not hardcoded) | ✅ |
| Add post-deployment health check to CI | ✅ |
| Create `docs/SYSTEM_ARCHITECTURE.md` | ✅ |
| Create `docs/DEVELOPMENT_ROADMAP.md` | ✅ |
| Create `docs/DATABASE_SCHEMA.md` | ⏳ |
| Merge to main and deploy | ⏳ |

---

## Phase 2 — Security Hardening, R2 Setup, Demo Mode Off
**Status:** ⏳ Pending  
**Prerequisites:** Phase 1 merged

| Task | Notes |
|---|---|
| Disable demo mode in production | Set `NEXT_PUBLIC_DEMO_MODE=false` in GitHub Secrets |
| Remove demo vars from Workers `wrangler.toml` | `DEMO_MODE`, `DEMO_TOKEN` |
| Add rate limiting to `POST /api/v1/auth/login` | Cloudflare rate limiting rule or D1-based |
| Create Cloudflare R2 bucket `hrgroups-documents` | For private document storage |
| Add R2 binding to `wrangler.toml` | `[[r2_buckets]] binding = "STORAGE"` |
| Implement signed upload URL endpoint | `POST /api/v1/documents/upload-url` |
| Implement signed download URL endpoint | `GET /api/v1/documents/:id/download-url` |
| Add token blacklist table for logout | `CREATE TABLE token_blacklist` |
| Implement `POST /api/v1/auth/logout` | Insert token into blacklist |
| Implement `POST /api/v1/auth/reset-password` | Currently returns 501 |

---

## Phase 3 — Core API Completeness
**Status:** ⏳ Pending

Ensure every required CRUD operation exists for all modules.

| Module | Missing Endpoints |
|---|---|
| Dairy | Feed stock CRUD, grass purchase CRUD |
| Poultry | Poultry health records CRUD |
| Paper | Spare parts CRUD |
| Finance | Journal entry manual creation + posting |
| Bills | Bill line items creation/update |
| Invoices | Invoice line items creation/update |
| Payments | Payment-to-bill allocation |
| Bank | Bank statement import, reconciliation |
| Employees | Attendance records, leave records, salary history |
| Inventory | Reorder alert queries |
| Notifications | Mark all read, notification preferences |
| Global search | Full-text search across all entities |

---

## Phase 4 — Accounting Engine
**Status:** ⏳ Pending

| Task | Notes |
|---|---|
| Auto-create journal entry on bill approval | Debit: Expense account; Credit: Payables |
| Auto-create journal entry on payment posting | Debit: Payables; Credit: Bank/Cash |
| Auto-create journal entry on invoice approval | Debit: Receivables; Credit: Revenue |
| Auto-create journal entry on payment receipt | Debit: Bank/Cash; Credit: Receivables |
| General ledger endpoint | `GET /api/v1/finance/ledger?account_id=...&from=...&to=...` |
| Trial balance endpoint | `GET /api/v1/finance/trial-balance?period=...` |
| P&L report endpoint | `GET /api/v1/finance/profit-loss?from=...&to=...` |
| Balance sheet endpoint | `GET /api/v1/finance/balance-sheet?date=...` |
| Web: accounting views | General ledger UI, trial balance UI |

---

## Phase 5 — Bills, Invoices, Payments Full Workflow
**Status:** ⏳ Pending

| Task |
|---|
| Bill creation form with line items (web) |
| Invoice creation form with line items (web) |
| Bill approval workflow (server-side) |
| Invoice approval workflow |
| Payment initiation form with bank account selection |
| Payment-to-bill/invoice allocation UI |
| Outstanding payables report |
| Outstanding receivables report |
| Overdue alerts |

---

## Phase 6 — Universal Entity 360
**Status:** ⏳ Pending

| Entity | Detail Page |
|---|---|
| Cow | `/dairy/cows/[id]` — tabs: Overview, Milk, Health, Breeding, Feed, Tasks, Expenses, Documents |
| Poultry Batch | `/poultry/batches/[id]` — tabs: Overview, Birds, Eggs, Feed, Health, Tasks, Revenue |
| Paper Machine | `/paper/machines/[id]` — tabs: Overview, Production, Downtime, Maintenance, Tasks |
| Supplier | `/suppliers/[id]` — tabs: Overview, Bills, Payments, History |
| Customer | `/customers/[id]` — tabs: Overview, Invoices, Payments, History |
| Employee | `/employees/[id]` — tabs: Overview, Attendance, Leaves, Salary, Tasks |
| Bill | `/bills/[id]` — full detail with lines, approval trail, payment history |
| Invoice | `/invoices/[id]` — full detail with lines, payment history |

---

## Phase 7 — Dairy Module (Complete)
**Status:** ⏳ Pending

| Feature |
|---|
| Add cow form (web + mobile) |
| Edit cow form |
| Cow photo upload (R2) |
| Record morning/evening milk (web + mobile) |
| Milk collection summary (daily/weekly/monthly charts) |
| Add health record form |
| Add breeding record form |
| Feed/grass stock management |
| Daily farm operations task checklist |

---

## Phase 8 — Poultry Module (Complete)
**Status:** ⏳ Pending

| Feature |
|---|
| Create batch form |
| Record bird count (mortality, arrivals, sold) |
| Record egg collection (morning/evening) |
| Poultry feed management |
| Poultry health records |
| Batch financial summary (cost vs revenue) |

---

## Phase 9 — Paper Industry Module (Complete)
**Status:** ⏳ Pending

| Feature |
|---|
| Add machine form |
| Record production (target vs actual, shift) |
| Record machine maintenance/breakdown |
| Machine running hours report |
| Spare parts inventory |
| Production cost analysis |

---

## Phase 10 — Inventory & Procurement
**Status:** ⏳ Pending

| Feature |
|---|
| Add inventory item form |
| Record purchase/receipt transaction |
| Record consumption transaction |
| Record wastage/adjustment |
| Low-stock alert display |
| Stock movement history |
| Supplier purchase orders |

---

## Phase 11 — Employees, Tasks & Activities
**Status:** ⏳ Pending

| Feature |
|---|
| Add employee form |
| Attendance entry |
| Leave request and approval |
| Salary payment recording |
| Employee salary history |
| Task creation form |
| Task assignment |
| Task completion workflow |
| Recurring task generation |

---

## Phase 12 — Document Management
**Status:** ⏳ Pending (depends on Phase 2 R2 setup)

| Feature |
|---|
| File upload UI (PDF, images, Excel) |
| Secure signed upload URL flow |
| File preview in browser |
| Attach documents to entities |
| Document search/filter |
| File size and type validation |

---

## Phase 13 — Exports (Excel, CSV, PDF)
**Status:** ⏳ Pending

| Export | Format |
|---|---|
| Company financial summary | Excel (multi-sheet) |
| Daily milk collection | Excel |
| Cow register | Excel |
| Poultry batch register | Excel |
| Bill register | Excel, CSV |
| Payment register | Excel, CSV |
| Bill / Invoice | PDF (professional template) |
| Payment voucher | PDF |
| Salary slip | PDF |
| All 31 mandatory reports listed in spec | Excel |

---

## Phase 14 — Notifications
**Status:** ⏳ Pending

| Feature |
|---|
| In-app notification list (read/unread) |
| Mark as read |
| Notification preferences |
| Firebase Cloud Messaging for mobile push |
| Web push (Service Worker) |
| Approval request notification |
| Overdue bill notification |
| Daily summary notification |

---

## Phase 15 — Flutter Mobile (Complete Integration)
**Status:** ⏳ Pending

| Screen | Action |
|---|---|
| Partners | Build from scratch |
| Notifications | Implement full UI |
| Dairy Feed | Build feed management screens |
| Dairy Health | Build health record screens |
| Poultry Eggs | Build egg management screens |
| Poultry Health | Build health screens |
| Paper Production | Build production record screens |
| Paper Maintenance | Build maintenance screens |
| All "Add" forms | Add create forms to all list screens |

---

## Phase 16 — Testing, Security Audit, Production Deployment
**Status:** ⏳ Pending

| Task |
|---|
| Write Workers API unit tests (Vitest + Miniflare) |
| Write Web component tests (Vitest) |
| Write Flutter widget tests |
| Security penetration testing (auth, injection, authorization bypass) |
| Performance testing (concurrent requests, D1 query times) |
| Confirm all acceptance criteria from spec |
| Remove demo mode permanently |
| iOS build via macOS CI runner |
| App Store / Play Store submission preparation |
| Final production health check |

---

## Acceptance Criteria Tracker

| Criterion | Status |
|---|---|
| Cow click → complete cow information | ⏳ Phase 7 |
| Poultry batch click → complete batch information | ⏳ Phase 8 |
| Machine click → complete machine information | ⏳ Phase 9 |
| All related records clickable | ⏳ Phase 6 |
| Bills link to suppliers and payments | ⏳ Phase 5 |
| Payments link to bank accounts | ⏳ Phase 5 |
| Approval rules work server-side | ✅ |
| Partners see authorized company records | ✅ |
| Posted accounting entries balance | ⏳ Phase 4 |
| Reports reconcile to accounting | ⏳ Phase 4 |
| Inventory is transaction-based | ✅ (table exists) |
| Excel exports contain actual data | ⏳ Phase 13 |
| PDF exports work | ⏳ Phase 13 |
| CSV exports work | ⏳ Phase 13 |
| Data imports validate before saving | ⏳ Phase 12 |
| Authentication is secure | ✅ (rate limiting Phase 2) |
| Demo mode disabled in production | ⏳ Phase 2 |
| Web and mobile show consistent records | ✅ (same API) |
| Cloud backups can be restored | ⏳ Phase 2 |
| Automated deployment works | ✅ |
| Production health checks pass | ✅ |
| No critical tests fail | ⏳ Phase 16 |
| No nonfunctional buttons remain | ⏳ Phase 16 |
