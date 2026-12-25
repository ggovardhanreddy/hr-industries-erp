# Test Plan

*Last updated: 2026-12-25*

---

## Status

> **Current testing status:** Most tests are **manual** (developer and QA manually exercise the app). Automated testing is planned but not yet implemented.

| Testing Type | Current Status | Target |
|---|---|---|
| Unit tests (Workers) | ❌ Not written | Vitest or jest-environment-miniflare |
| Integration tests (API) | ❌ Not written | Hono test client + D1 in-memory |
| E2E tests (Web) | ❌ Not written | Playwright |
| Manual smoke tests | ✅ Done on each deploy | Maintain forever |
| Mobile tests | ❌ Not written | Flutter test framework |

---

## Critical Test Cases

### Authentication

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| AUTH-01 | Login with valid email + password | Returns JWT, sets cookie, 200 OK | 🔴 Critical |
| AUTH-02 | Login with wrong password | 401, no cookie set | 🔴 Critical |
| AUTH-03 | Login with non-existent email | 401, no information leakage | 🔴 Critical |
| AUTH-04 | Access protected route without token | 401 Unauthorized | 🔴 Critical |
| AUTH-05 | Access protected route with expired JWT | 401 Unauthorized | 🔴 Critical |
| AUTH-06 | Access protected route with tampered JWT | 401 Unauthorized | 🔴 Critical |
| AUTH-07 | Company A's token cannot access Company B's data | 403 or empty data | 🔴 Critical |
| AUTH-08 | Change password invalidates old password | Old password login fails after change | 🟠 High |

---

### Cow Management

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| COW-01 | Create cow with required `cow_id` | 201, cow returned | 🔴 Critical |
| COW-02 | Create cow with duplicate `cow_id` in same company | 400 or 409, unique violation | 🔴 Critical |
| COW-03 | Create cow with same `cow_id` in different company | 201, allowed (different tenant) | 🔴 Critical |
| COW-04 | Get cow list — deleted cows excluded | Deleted cows not in results | 🔴 Critical |
| COW-05 | Get cow detail — includes today's milk, prescription count | Stats fields present | 🟠 High |
| COW-06 | Soft delete cow | `deleted_at` set, status = sold | 🔴 Critical |
| COW-07 | Record milk for deleted cow | 404 Not Found | 🔴 Critical |
| COW-08 | Update cow status to `dry` | Status updated, 200 OK | 🟠 High |

---

### Milk Recording

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| MILK-01 | Record milk for cow on a date | 201, milk record created | 🔴 Critical |
| MILK-02 | Record milk for same cow same date twice | 400, unique constraint violation | 🔴 Critical |
| MILK-03 | Record milk with negative quantity | 400, validation error | 🔴 Critical |
| MILK-04 | Today's milk summary reflects new record | Total updated correctly | 🔴 Critical |
| MILK-05 | Cow with active withholding — new milk record `is_saleable = 0` | Correctly flagged | 🔴 Critical |
| MILK-06 | Cow with expired withholding — new milk record `is_saleable = 1` | Correctly flagged | 🔴 Critical |
| MILK-07 | 30-day milk summary aggregates correctly | Totals match individual records | 🟠 High |

---

### Medicine Administration

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| MED-01 | Create prescription with vet_name | 201, prescription created | 🔴 Critical |
| MED-02 | Create prescription without vet_name | 400, validation error | 🔴 Critical |
| MED-03 | Mark dose as given | `medicine_dose_log.status = 'given'`, `stock_deducted = 1` | 🔴 Critical |
| MED-04 | Give same dose twice | Second attempt: 400 (stock_deducted already 1 or unique constraint) | 🔴 Critical |
| MED-05 | Stock decreases after dose given | `medicine_items.current_stock` decremented | 🔴 Critical |
| MED-06 | Stock cannot go negative | 400 error if quantity_used > current_stock | 🔴 Critical |
| MED-07 | Administration record cannot be updated | 405 Method Not Allowed or 400 | 🔴 Critical |
| MED-08 | Administration record cannot be deleted | 405 Method Not Allowed or 400 | 🔴 Critical |
| MED-09 | Withholding created when medicine administered | `milk_withholding` record + `cows.withholding_active = 1` | 🔴 Critical |

---

### Feed Distribution

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| FEED-01 | Record feed distribution for cow | 201, feed_distribution created | 🟠 High |
| FEED-02 | Distribution reduces feed stock | `feed_items.current_stock` decremented | 🔴 Critical |
| FEED-03 | Distribute more than available stock | 400, insufficient stock | 🔴 Critical |
| FEED-04 | Record feed purchase | Stock increases | 🔴 Critical |
| FEED-05 | Feed below reorder level triggers notification | Notification event created | 🟠 High |

---

### Financial — Journal Entries

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| FIN-01 | Post balanced journal entry | Status = 'posted', no error | 🔴 Critical |
| FIN-02 | Post unbalanced journal entry (debit ≠ credit) | 400, constraint violation | 🔴 Critical |
| FIN-03 | Post journal entry with zero debit | 400, constraint violation | 🔴 Critical |
| FIN-04 | Delete a posted journal entry | Should be blocked / reversed only | 🔴 Critical |
| FIN-05 | Bill paid_amount cannot exceed total_amount | 400 on overpayment | 🔴 Critical |
| FIN-06 | Payment with idempotency_key — duplicate attempt | 409 or no-op | 🔴 Critical |

---

### Security Tests

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| SEC-01 | SQL injection in cow_id parameter | Input sanitised, no DB error | 🔴 Critical |
| SEC-02 | XSS in cow name field | Stored as text, not executed | 🔴 Critical |
| SEC-03 | Access another company's cows by guessing UUID | 404 (company_id check) | 🔴 Critical |
| SEC-04 | Modify another user's password | 403 | 🔴 Critical |
| SEC-05 | CORS from disallowed origin | Request rejected | 🟠 High |
| SEC-06 | Access R2 object directly (without auth) | 403 (private bucket) | 🔴 Critical |
| SEC-07 | Brute force login (100 attempts) | Currently: succeeds ⚠️ (rate limiting not implemented) | 🔴 Critical |

---

### Data Integrity Tests

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| INT-01 | Delete a cow that has milk records | Soft delete only, milk records preserved | 🔴 Critical |
| INT-02 | Delete a supplier referenced by an active bill | 400, RESTRICT FK violation | 🔴 Critical |
| INT-03 | Delete a medicine item that has administrations | 400, RESTRICT FK violation | 🔴 Critical |
| INT-04 | Closing record unique per day | Duplicate closing returns 400 | 🟠 High |
| INT-05 | Journal entry entry_number unique per company | Duplicate returns 400 | 🔴 Critical |
| INT-06 | Approval vote unique per partner per request | Second vote returns 400 | 🔴 Critical |

---

### Workflow Tests

| ID | Test Case | Steps | Expected Result | Priority |
|---|---|---|---|---|
| WF-01 | Full cow lifecycle | Create → Milk → Health Record → Prescription → Medicine Admin → Withholding → Closing | All steps succeed, withholding flags milk correctly | 🔴 Critical |
| WF-02 | Full payment approval flow | Create payment → Create approval request → 2 votes approved → Status = paid | Payment paid after required approvals | 🟠 High |
| WF-03 | Calf born from calving event | Record calving in breeding → Create calf → Link mother | Calf count on cow increases | 🟠 High |
| WF-04 | Daily farm closing | Enter all required records → Close day → Reopen with reason | Status transitions correctly | 🟠 High |
| WF-05 | Low stock → purchase request → receive | Stock hits reorder → Notification → PR created → Approved → Stock received | Stock increases only after receive | 🔴 Critical |

---

### Synchronisation / Concurrency Tests

| ID | Test Case | Expected Result | Priority |
|---|---|---|---|
| SYNC-01 | Two users update same cow concurrently | Last write wins (acceptable for now) | 🟡 Medium |
| SYNC-02 | Two workers mark same dose as given simultaneously | Idempotency / unique constraint prevents double-give | 🔴 Critical |
| SYNC-03 | Mobile offline: draft milk entry synced | Sync resolves UNIQUE conflict gracefully | 🟡 Medium (future) |

---

## Test Environment Setup (Planned)

```bash
# Install Vitest for Workers testing
npm install -D vitest @cloudflare/vitest-pool-workers

# Run unit tests
npm test

# Run integration tests with D1 in-memory
wrangler dev --local --test
```

---

## Manual Smoke Test Checklist (Run After Each Deploy)

- [ ] Login with valid credentials
- [ ] View cow list
- [ ] Create a new test cow
- [ ] Record milk for the test cow
- [ ] View today's milk summary
- [ ] View dashboard metrics
- [ ] Create a task and mark it complete
- [ ] View finance bills list
- [ ] Logout

---

## Notes

1. Automated tests are the **highest-priority technical debt item** after feature completion
2. D1 in-memory SQLite testing is supported by Cloudflare's Vitest pool workers
3. All critical (🔴) test cases should be automated before the first public release
4. Mobile Flutter tests require `flutter test` framework with mock HTTP responses
