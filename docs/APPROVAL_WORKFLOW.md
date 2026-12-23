# HR Industries – Joint Approval Workflow

## 1. Overview

Every outgoing payment in HR Industries MUST pass a joint approval process before the funds are disbursed.

This prevents single-party financial decisions and ensures all business partners maintain visibility and control.

---

## 2. Default Approval Policy

```
Step 1: Authorized partner INITIATES the payment request.
Step 2: Owner APPROVES (must be a different person from the initiator).
Step 3: At least ONE OTHER authorized partner APPROVES.
Step 4: Payment is marked FULLY APPROVED.
Step 5: Initiator (or any authorized partner) records the ACTUAL PAYMENT.
```

### Rules

| Rule                                                          | Enforcement                             |
|---------------------------------------------------------------|-----------------------------------------|
| Initiator cannot approve their own request                    | Server-side check in `approve-payment`  |
| Owner approval is required                                    | Required vote with role check           |
| At least one other partner approval required                  | Vote count check                        |
| Duplicate approvals prevented                                 | UNIQUE constraint on approval_votes     |
| Race conditions prevented                                     | Row-level lock with SELECT FOR UPDATE   |
| Payment journal entry created only after full approval        | Edge Function enforced                  |

---

## 3. Database Flow

```
payments (status: pending_approval)
    └── approval_requests (status: pending, required_approvals: 2)
            └── approval_votes (partner_id, vote: approved/rejected)
```

### Status Transitions

```
pending_approval
    → approved    (all required votes received)
    → rejected    (any required voter rejects)
    → cancelled   (initiator cancels before approval)
    → paid        (payment executed after approval)
```

---

## 4. API (Edge Function) Design

### POST /functions/v1/initiate-payment

```json
{
  "company_id": "uuid",
  "amount": 50000.00,
  "payment_method": "bank_transfer",
  "bank_account_id": "uuid",
  "payee_type": "supplier",
  "payee_id": "uuid",
  "bill_ids": ["uuid"],
  "description": "Feed supplier payment",
  "idempotency_key": "uuid"
}
```

**Server actions:**
1. Validate idempotency key.
2. Verify initiator is an active partner.
3. Create `payments` record with status `pending_approval`.
4. Create `approval_requests` record.
5. Send notification to all partners (excluding initiator).
6. Return payment_id.

---

### POST /functions/v1/approve-payment

```json
{
  "payment_id": "uuid",
  "vote": "approved",
  "comment": "Verified bill attached"
}
```

**Server actions:**
1. Lock the `approval_requests` row (SELECT FOR UPDATE).
2. Verify voter is not the initiator.
3. Verify voter has not already voted.
4. Check voter role for required approvals.
5. Insert `approval_votes` record.
6. Count total votes.
7. If `required_approvals` reached AND owner voted:
   - Update `approval_requests.status = 'fully_approved'`
   - Update `payments.status = 'approved'`
   - Send approval complete notification.
8. Return updated status.

---

### POST /functions/v1/reject-payment

```json
{
  "payment_id": "uuid",
  "reason": "Invoice not matching"
}
```

**Server actions:**
1. Record rejection vote.
2. Update `payments.status = 'rejected'`.
3. Update `approval_requests.status = 'rejected'`.
4. Notify initiator of rejection with reason.

---

### POST /functions/v1/execute-payment

```json
{
  "payment_id": "uuid",
  "actual_payment_date": "2026-12-23",
  "reference": "UTR123456"
}
```

**Server actions:**
1. Verify payment status is `approved`.
2. Create journal entry:
   ```
   DR  Payable / Expense Account    XXX
     CR  Bank / Cash Account              XXX
   ```
3. Update bill `paid_amount`.
4. Update bank account `current_balance`.
5. Update payment status to `paid`.
6. Send payment confirmation notification.

---

## 5. Notifications During Workflow

| Event                   | Who is Notified                    |
|-------------------------|------------------------------------|
| Payment initiated        | All partners (except initiator)    |
| Approval received        | Initiator + all partners           |
| Rejection received       | Initiator + all partners           |
| Fully approved           | All partners                       |
| Payment executed         | All partners                       |
| Payment overdue (unpaid) | All partners                       |

---

## 6. Configurable Policy (Future)

The approval policy can be configured per company:
- Minimum number of approvals required.
- Whether owner approval is mandatory.
- Threshold amount above which approval is required.
- Which partners have approval authority.

This is stored in `companies.settings` as JSONB and enforced server-side.
