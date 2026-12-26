# HR INDUSTRIES – Complete Code Audit

Audit date: 26 Dec 2026. Basis: the **current source code** on branch `audit/followups` (not older audit documents).

## How the tests were run (read this first)

- **API tests:** 90 automated tests (`workers/api`, `npm test`) run the real Hono application against an in-memory SQLite database built from all 17 migrations, with an in-memory R2 stand-in and foreign keys enforced. They are a close model of Cloudflare D1, **not the live database**. No production data was read or changed.
- **Audit probe:** `workers/api/test/audit/probe.mjs` calls about 45 endpoints across modules and prints PASS/FAIL. It found the bugs in section "Bugs found and fixed during this audit".
- **Not run:** `next build`, browser tests, Flutter build/analyze/tests, Lighthouse, live-site admin sessions (I do not hold admin passwords), real Cloudflare R2/D1.
- **Status meaning:** WORKING = an actual test I ran passed. PARTIAL / BROKEN / MISSING as defined in the brief. UNVERIFIED = code exists but I could not test it (web UI behaviour, mobile).
- Web UI statuses are therefore never WORKING unless the API test covers the data path; the screen itself is UNVERIFIED.

## 1. Overall project health

| Area | Health |
|---|---|
| Authentication, sessions, CSRF, audit log, default-deny API | Good, tested (WORKING) |
| Backend business logic | Mixed. Core stock and money paths exist, but **six features failed in production-like conditions** because of database foreign-key mistakes (now fixed, see below) |
| Medicine | Items, batches, prescriptions, administrations exist. **Ledger, wastage, expiry/quarantine, totals, FEFO and batch decrement are missing** |
| Feed | Items, purchases, distribution exist. **No per-shed stock** |
| Mobile (Flutter) | Covers about a third of the modules. **No medicine, feed, dung, milk-sales, closing, approvals, shed or photo upload.** Never compiled here |
| Web UI | Largely present; unverified in a browser by me |
| Recovery | JSON backup export exists; **no restore** |

Verdict: the platform is a solid, secure base with real functional gaps. Do not treat the website as production-complete for medicine, feed-by-shed, closing and mobile.

## 2. Bugs found and fixed during this audit (all with regression tests)

| # | Bug (root cause) | Effect before fix | Fix | Test |
|---|---|---|---|---|
| 1 | `medicine_administrations.administered_by` references `employees(id)` but the API stored the **user id** | Every confirmed medicine administration failed with HTTP 500 (FK). Stock could never be deducted from the UI | store `NULL` | `fk-regressions` |
| 2 | `feed_distribution.distributed_by` same mistake | Feed distribution always failed (500) | `NULL` | `fk-regressions` |
| 3 | `calf_weights.recorded_by` and `calf_milk_feeding.recorded_by` same mistake | Calf weight and feeding records failed | `NULL` | `fk-regressions` (weight) |
| 4 | `health_observations.reported_by` defaulted to the user id | Health observations without an explicit reporter failed | default `NULL` | code fix; **no automated test yet** |
| 5 | Daily closing wrote `audit_logs.action = 'review'/'close'/'reopen'`, which the table CHECK rejects | Review, Close and Reopen failed (500); **Daily Closing could not be completed** | map to `UPDATE`/`POST`, step stored in `new_data` | `fk-regressions` (review). Close and reopen share the fix |
| 6 | Prescription items: `frequency` and `duration_days` NOT NULL but optional in the API; `vet_name` NOT NULL | Prescription without those fields returned 500 | defaults | `fk-regressions` |
| 7 | Calf creation without `health_status` bound `NULL` to a NOT NULL column | Calf create failed unless the field was sent | default `healthy`, enum validated | `fk-regressions` |
| 8 | Second salary payment for a month hit the UNIQUE constraint | HTTP 500 | clean 409 | `fk-regressions` |
| 9 | Public cow list and detail returned `purchase_price` and `seller_id` | Confidential purchase cost visible to anyone | stripped unless administrator | `fk-regressions` |

Other columns referencing `employees(id)` (`worker_id`, `assigned_to`, `collector_id`, `released_by`, `requested_by`, `recorded_by` in several tables) were not all exercised. See "Unverified" below.

## 3. Critical security problems

| Finding | Status |
|---|---|
| Public API can only read; every write needs an administrator session, CSRF header and origin check | WORKING (`security.test`) |
| Private prefixes (employees, finance, documents, backups, sales, billing, approvals, records, notifications, dashboard) return 401 publicly | WORKING (security tests and probe) |
| Public could read cow purchase price | FIXED this audit |
| **Public can still read other commercial data** through public GET routes: medicine purchase batches with `unit_cost`, supplier lists, milk sale availability is private but `/purchasing/*` and `/medicines/batches` are public reads | PARTIAL. Needs a review of which fields public users should see (High) |
| Mobile token is stored in `shared_preferences` (not encrypted) | PARTIAL (Medium): use secure storage |
| Passwords limited to 4 to 12 characters by the owner's choice; PBKDF2 at 100,000 iterations (Workers limit) | PARTIAL by design. Lockout and throttling mitigate. Longer passwords are strongly recommended |
| Document upload: type allow-list, 10 MB limit, private R2, served only to administrators, never deleted | WORKING (`documents.test`) |
| Photo upload (`/media`): JPEG/PNG/WebP, 5 MB, private | UNVERIFIED beyond the earlier suite (covered in `api.test`) |
| Audit log of mutations with redaction | WORKING (`security.test`) |

## 4. Data integrity problems

| Problem | Priority |
|---|---|
| Medicine `current_stock` is a stored counter with **no ledger table**; no opening-stock record, wastage, expiry/quarantine or adjustments; cannot reconcile | Critical |
| Administration does **not** decrement a batch unless a batch id is sent; there is no FEFO. Batch `remaining_qty` and item `current_stock` can drift apart | Critical |
| Batch accepted with an **expiry date in the past** (probe) | High |
| Administration is not idempotent: a retried request after a network failure deducts twice (no idempotency key; payments have one, medicine does not) | High |
| Feed stock is one number per item: **no per-shed (HR/LR) stock** or per-shed purchase | High |
| A **closed day does not lock other modules**: dung (and others) accept new rows for a finalised date | High |
| Calf and other `shed` fields are free text; only the cow register enforces HR/LR | Medium |
| Archive/delete exists for the modules in `records.ts`; **reversal screens for salary and stock are missing** | Medium |
| Employee-FK columns not yet exercised (see above) may hold the same bug class | High (verify) |
| Payment, bill and salary balances: bill/invoice settlements reconcile (WORKING). **Salary payments do not reconcile with a saved payslip**; advance recovery is never recorded against `salary_advances.recovered_amount` | High |

## 5. Module-by-module feature audit

Columns: Feature | Current implementation (evidence) | Test and result | Status | Missing | Priority | Recommended implementation.

### Dashboard
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Dashboard data | `routes/dashboard.ts` (admin only), `components/dashboard/*` | Public GET blocked 401 (probe). Content not exercised | UNVERIFIED | Shed-wise tiles, closing status | Medium | Add shed counts, low-stock, expiring medicine, pending approvals |
| Cash widget | Links now go to `/bills` | none | UNVERIFIED | Reads old finance endpoints | Low | Rebase on settlements |

### Dairy / Cows
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Add cow with required shed | `routes/dairy.ts` | `sheds.test` | WORKING | UI not browser-tested | – | – |
| Edit, archive, restore, permanent-delete guard | `dairy.ts`, `CowArchiveDialog.tsx` | `security.test` | WORKING | – | – | – |
| Shed register, counts, transfer history | `dairy.ts`, `CowsListClient.tsx` | `sheds.test` | WORKING (API); UI UNVERIFIED | Transfer history UI on cow profile | Medium | Show history tab |
| Legacy cows without confirmed shed | shown as "Shed Not Assigned" | `sheds.test` | WORKING | Bulk assign screen | Low | – |
| Cow photo upload/replace | `routes/media.ts`, `PhotoDialog` | `api.test` | PARTIAL | Mobile photo upload missing | Medium | Add image picker in Flutter |
| Public financial leakage | fixed | `fk-regressions` | WORKING | – | – | – |
| Cow SSR profile "not found" for some cows | `CowDetailLoader` fallback | not diagnosed | UNVERIFIED | Root cause | Medium | Reproduce on live with an admin |

### Calves
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Create calf, weights | `calves.ts` | `fk-regressions` | WORKING (after fixes) | Feeding, calf health not tested | Medium | Add tests |
| Twins / multiple calves, mother link | `mother_id` | create tested with mother | PARTIAL | No twin grouping or dam-sire UI | Medium | Add birth-event grouping |
| Calf shed | free text | – | PARTIAL | HR/LR enforcement | Medium | Same enum as cows |
| Archive calf | `records.ts` | `records.test` | WORKING | – | – | – |

### Medicine Inventory
Updated after the medicine work (migrations 0018 and 0019). "API-tested" means exercised by `medicine-ledger`, `scan-assist` or `label-parser` tests that were actually run (103/103 pass). **No browser or `next build` run was possible, so every web screen below is type-checked only.**

| Feature | Implementation | Test | Status | Remaining | Pri |
|---|---|---|---|---|---|
| Create item, duplicate name+strength blocked | `medicines.ts` | probe | WORKING (API-tested) | – | – |
| Master fields incl. precautions and instructions | migrations 0011, 0018 | `medicine-ledger` | WORKING (API-tested) | `bottle` stock unit not offered: the DB CHECK on `unit` forbids it and changing it needs a table rebuild | Low |
| Batches; expired batch refused | `POST /batches` | `medicine-ledger` | WORKING (API-tested) | – | – |
| Prescription creation does not deduct | `POST /prescriptions` | `fk-regressions` | WORKING (API-tested) | – | – |
| Confirmed administration deducts once, FEFO, idempotency key, rejects insufficient usable stock | `POST /administrations` | `medicine-ledger` | WORKING (API-tested) | Web form does not yet send an idempotency key | Medium |
| Ledger, wastage, expired write-off, authorised adjustments | `/items/:id/ledger`, `/adjust`, `medicine_adjustments` | `medicine-ledger` | WORKING (API-tested) | Quarantine and reserved quantities are always 0 (no such workflow exists) | Medium |
| Totals received / used / available / purchase requirement | `/items`, `/items/:id/summary` | `medicine-ledger` | WORKING (API-tested) | – | – |
| Table with Photo, Brand, Dosage Form, Available Stock, Reorder Level, actions | `MedicinesView.tsx` | `tsc` only | PARTIAL (not browser-tested) | Visual check | High |
| Summary cards, search, filters, sorting | `MedicinesView.tsx` | `tsc` only | PARTIAL (not browser-tested) | Filtering is client-side over the full list | Medium |
| Read-only details popup with batches, ledger, prescriptions, administrations, full image | `MedicineDetailsDialog.tsx` | `tsc` only | PARTIAL (not browser-tested) | Prescriptions are filtered client-side | Medium |
| Add/Edit form sections A to D, dropdowns, camera, preview, replace, remove with confirm | `AddMedicineModal.tsx` | `tsc` only | PARTIAL (not browser-tested) | Photo removal path relies on the media route archiving the primary photo (not exercised here) | High |
| Adjust stock dialog | `AdjustStockModal.tsx` | API tested; UI `tsc` only | PARTIAL | – | Medium |
| Label parser (name, strength, form, batch, expiry, manufacturer, per-field source and confidence) | `apps/web/lib/medicine-label.ts` | `label-parser` | WORKING (unit-tested on synthetic label text; **not on real photos**) | Accuracy on real labels is unknown | High |
| OCR in browser (Tesseract.js loaded from jsDelivr at run time) and editable review screen | `LabelScanner.tsx` | `tsc` only | UNVERIFIED | Never run: library load, accuracy and mobile camera behaviour all untested | High |
| Optional AI assist (text only, never the photo), enable switch, daily limit, usage log | `/scan-assist`, `/ai/*`, migration 0019 | `scan-assist` with a **mock** binding | PARTIAL | Not tested against real Workers AI. Model availability and free-tier eligibility not verified. No `[ai]` binding is in `wrangler.toml`, so it is off until you add one | Medium |
| Web/mobile sync | mobile has no medicine screen | `inventory-sync` | PARTIAL | Flutter medicine module | High |

### Feed
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Items, purchase, stock | `feed.ts` | probe | WORKING | – | – | – |
| Distribution to cow/calf/shed | `feed.ts` | `fk-regressions` | WORKING (after fix) | – | – | – |
| Stock separately for Shed A and Shed B | none: `feed_items.current_stock` is global | probe | MISSING | – | High | `feed_shed_stock` ledger; transfers between sheds |
| Days remaining, shed consumption report | summary has 4 counters | probe | MISSING | – | Medium | Add |
| Duplicate screens `/feed` and `/dairy/feed` | two routes | – | PARTIAL | Consolidate | Low | Redirect one |

### Cleaning, Facilities
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Cleaning tasks/logs, water & facility logs | `cleaning.ts`, `facilities.ts` | archive paths only (`records.test`) | UNVERIFIED | Create paths untested (employee-FK risk) | High | Test all create endpoints |

### Dung
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Collection, sales | `dung.ts` | probe, `ledgers.test` | WORKING | Sale payment not linked to Bills | Medium | Link to invoices |
| Shed-wise ledger | `GET /dung/ledger` | `ledgers.test` | WORKING | Bags/loads not convertible | Low | Add conversion factors |

### Milk production and sales
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Milk by shed (litres) | `GET /dairy/milk-by-shed` | `ledgers.test` | WORKING | Uses cow's current shed, not shed at the time | Medium | Store shed on the record |
| Milk sales, customers, receipts | `sales.ts` | probe: availability 200 | PARTIAL | Create/receipt flow not exercised | High | Add tests; keep production and sales separate (availability endpoint does) |
| Production vs sales separation | `/sales/availability` | probe | WORKING | – | – | – |

### Breeding, Health Centre
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Breeding records | `breeding.ts` | archive only | UNVERIFIED | – | Medium | Test create/edit |
| Health observations | `health.ts` | fix only | UNVERIFIED | Needs test | High | Add test |
| Milk withholding | table `milk_withholding` | – | UNVERIFIED | – | Medium | – |

### Purchasing
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Suppliers, POs, goods receipts | `purchasing.ts` | probe: PO route validates lines | PARTIAL | Receipt does not feed medicine/feed ledgers (unverified) | High | Receipt posts into the authoritative ledgers |
| Purchase requirements from low stock | none | – | MISSING | – | Medium | Derive from reorder/target |

### Daily Closing
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Review step before close | `closing.ts` | probe, `fk-regressions` | WORKING (after fix) | – | – | – |
| Close needs complete data or override reason | `closing.ts` | probe: 422 | WORKING | – | – | – |
| Reopen with reason, owner only | `closing.ts` | code review | UNVERIFIED | Test | Medium | Add test |
| Finalised day locks other modules | none | probe | MISSING | – | High | Reject writes dated on a closed day |

### Poultry, Paper
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Poultry batches create | `poultry.ts` | probe | WORKING | Daily records, eggs, sales not tested | Medium | Add tests |
| Paper machines create | `paper.ts` | probe | WORKING | Production, maintenance not tested | Medium | Add tests |

### Employees and payroll
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Employee CRUD, archive | `employees.ts`, `records.ts` | `records.test`, `payslip.test` | WORKING | – | – | – |
| Payslip from attendance | `GET /:id/payslip` | `payslip.test` | WORKING | Not saved as a payment | High | "Save as paid" must record recovery |
| Salary payment, duplicate month | `POST /:id/salary` | `fk-regressions` | WORKING | Reconciliation with balance; daily/weekly runs | High | Payment run per period |
| Advances | `POST /:id/advances` | probe | PARTIAL | `recovered_amount` never updated | High | Update on paid payslip |
| Confidential data private | 401 publicly | probe | WORKING | – | – | – |

### Bills and Invoices
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Partial payments, overpayment refused, reversal | `billing.ts` | `billing.test` | WORKING | UI unverified | – | – |
| Paid-out vs received overview | `GET /billing/overview` | `billing.test` | WORKING | – | – | – |
| Creating bills/invoices from the UI | old `finance.ts` forms | not tested | UNVERIFIED | – | Medium | Test |
| Duplicate payment prevention | `finance.ts` payments use idempotency key; settlements do not | – | PARTIAL | Idempotency on settle | Medium | Add key |

### Approvals
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Full workflow | `approvals.ts` | `approvals.test` | WORKING (API) | Attachments, link to source record | Medium | – |

### Documents and reports
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Upload, download, preview, replace, archive | `documents.ts` | `documents.test` | WORKING (API). **Previously broken** (upload wrote non-existent columns) | UI unverified | – | – |
| Reports | `reports` page, Excel panel | not tested | UNVERIFIED | – | Medium | Test exports |

### Search, notifications, backups
| Feature | Implementation | Test | Status | Missing | Pri | Recommendation |
|---|---|---|---|---|---|---|
| Search | `search.ts` | role groups tested earlier | PARTIAL | – | Low | – |
| Backup export | `backup.ts` JSON, admin only | 401 publicly | PARTIAL | **No restore, no scheduled backup, R2 files not backed up** | High | Scheduled D1 export plus documented restore drill |
| Notifications | `notifications.ts` | 401 publicly | UNVERIFIED | – | Low | – |

### Navigation and structure
| Feature | Status | Note |
|---|---|---|
| Finance, Bank & Cash, Payments, Activities removed from navigation | WORKING in code | Routes `/finance`, `/bank`, `/payments`, `/activities` still exist (data preserved) |
| About opens first | WORKING in code | Browser-unverified |
| Duplicate pages `/dairy/medicines`, `/dairy/feed`, `/dairy/dung`, `/dairy/cleaning` vs `/medicines` etc. | PARTIAL | Pick one canonical route |

## 6. Web/mobile synchronization gaps

- One authoritative backend for both: **true** (same Workers API).
- Inventory medicine/feed rows now come from `medicine_items` and `feed_items` (WORKING, `inventory-sync.test`).
- Web refreshes every 30 s and on focus. **Mobile has no auto-refresh tested.**
- Flutter has **no** screens for medicines, feed, dung, milk sales, daily closing, approvals, sheds, bills settlement, documents upload or photos. None of the eight sync tests in the master spec can run today.
- The mobile app has never been compiled in this audit.

## 7. Missing features (summary)

Medicine ledger, wastage and quarantine, FEFO, totals, details popup, label scanner; per-shed feed stock; closed-day locking; salary payment run with advance recovery; backup restore; mobile modules above; purchasing receipts posting into stock ledgers.

## 8. Broken features

All nine items in section 2 were broken before this audit's fixes. Still broken or likely broken: none confirmed beyond them, but the employee-FK columns in cleaning, water, dung and breeding creation paths are **UNVERIFIED**.

## 9. Recommended implementation order

1. **Deploy the nine fixes** (they restore feed, medicine administration, closing, calves).
2. Verify the remaining employee-FK creation paths with tests (cleaning, facilities, dung workers, breeding, milk collector).
3. Medicine: ledger table, FEFO batch decrement, idempotency, expiry validation, totals, then the details popup, filters and photo/camera improvements.
4. Feed per-shed ledger and shed transfers.
5. Closed-day locking across modules.
6. Salary payment run recording advance recovery.
7. Backup schedule and a tested restore procedure.
8. Public read review (hide unit costs and supplier data).
9. Flutter modules in business order: medicine, feed, closing, milk sales, approvals, with secure token storage.
10. Medicine label scanner (free OCR first).

## 10. Items the audit could not establish

Web screen behaviour in a browser, live D1/R2 behaviour, Flutter, Core Web Vitals, real administrator sign-in on the live site, existing live medicine records and image references (cannot be read from here), and whether `next build` succeeds (deploy history suggests it does).

## Addendum: follow-up work after this report was first written

Tests: 119 of 119 pass (`npm test` in `workers/api`). All of the below is API-level evidence. Web screens were type-checked only.

| Item | Before | Now | Evidence | Still open |
|---|---|---|---|---|
| Public exposure of costs and suppliers | PARTIAL | WORKING (API-tested) | `public-exposure.test`: public responses drop cost, bill, supplier, price, salary and contact keys; `/purchasing` is admin only; search no longer returns suppliers to the public | Key-name list is a safety net, not a per-route review of every field |
| Feed stock per shed | MISSING | WORKING (API-tested) | `feed-shed.test`, migration 0020: purchases, wastage and distributions need a shed; Shed A cannot use Shed B stock; transfers keep the total; existing stock starts "not allocated" | Web panel not browser-tested; mobile has no feed screen |
| Closed day locks records | MISSING | PARTIAL (API-tested) | `closed-day-salary.test`: new records dated a closed day get 423 until reopened | Reads the date from the request body only, so edits that do not resend a date and multipart uploads are not caught |
| Salary and advance recovery | BROKEN link | WORKING (API-tested) | migration 0021: a paid salary recovers advances oldest first, net must equal basic + allowances − deductions − recovery, cancel reverses, overdraw refused | Payroll run screen for many employees not built |
| Backup restore and schedule | PARTIAL | PARTIAL (API-tested) | `backup-restore.test`: restore is additive (adds missing rows, never overwrites or deletes); nightly verified snapshot at about 01:30 IST; download button fixed (it used a removed token) | Not run against live D1/R2. No retention clean-up (nothing is ever deleted) |
| Goods receipts into stock ledgers | PARTIAL | WORKING (API-tested) | `receipts.test`: medicine batches and feed per shed are posted; expired medicine refused | – |
| Ear-tag change | BROKEN | WORKING (API-tested) | `fk-regressions2.test`: the history row used the user id for an employee column and always returned 500 | – |
| Other employee-linked creates (cleaning, facilities, dung worker, breeding, collector) | UNVERIFIED | PARTIAL | Code review found no further place that stores a user id in an employee column. A wrong employee id typed by a client still gives 500, not 400 | Add 400 validation |
| Flutter app | PARTIAL | PARTIAL (unchanged) | Not started: there is no Flutter compiler here, and untested Dart could break the build | Medicine, feed, dung, milk-sales, closing, approvals, shed and photo screens; secure token storage |
