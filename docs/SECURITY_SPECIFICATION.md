# HR Industries – Security Specification

## 1. Authentication

- Supabase Auth with email/password.
- MFA via TOTP (enforced for owner).
- JWT tokens: access (1h), refresh (7d).
- Secure password recovery via email OTP.
- Partner invitation via signed email link (expires 48h).
- All auth endpoints rate-limited (5 attempts / 15 min).

---

## 2. Row Level Security (RLS)

Every table has RLS enabled. Base policy:

```sql
-- Enable RLS on every table
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;

-- Base: partners can only see their own company data
CREATE POLICY "company_isolation" ON <table>
  FOR ALL
  USING (company_id = (auth.jwt() ->> 'company_id')::uuid);
```

### Special Policies

**journal_entries – No direct client write:**
```sql
CREATE POLICY "no_direct_insert" ON journal_entries
  FOR INSERT
  WITH CHECK (FALSE);
-- Only Edge Functions (service role) can insert journal entries.
```

**audit_logs – Append-only:**
```sql
CREATE POLICY "append_only" ON audit_logs
  FOR SELECT USING (company_id = (auth.jwt() ->> 'company_id')::uuid);
CREATE POLICY "no_update" ON audit_logs
  FOR UPDATE WITH CHECK (FALSE);
CREATE POLICY "no_delete" ON audit_logs
  FOR DELETE USING (FALSE);
```

**approval_votes – Voter identity:**
```sql
CREATE POLICY "own_votes_only" ON approval_votes
  FOR INSERT
  WITH CHECK (
    partner_id = (
      SELECT id FROM partners WHERE user_id = auth.uid()
    )
  );
```

---

## 3. Edge Functions Security

All sensitive operations run in Supabase Edge Functions using the service-role key:

| Operation                | Why Edge Function                              |
|--------------------------|------------------------------------------------|
| Post journal entry       | Enforce debit=credit, no direct client write   |
| Initiate payment         | Create approval workflow atomically             |
| Approve payment          | Row-level lock, race condition prevention      |
| Execute payment          | Journal entry + balance update atomically      |
| Invite partner           | Service-role required to create auth user      |
| Close financial year     | Multi-step atomic operation                    |

The service-role key is NEVER sent to any client. It lives only in Edge Function environment variables.

---

## 4. Document Storage Security

- Documents stored in Supabase Storage bucket `company-documents`.
- Bucket is private (no public access).
- Access via signed URLs with 1-hour expiry.
- Storage path: `{company_id}/{industry}/{document_type}/{file_id}.{ext}`
- RLS policy on storage objects enforces company_id prefix check.

```sql
CREATE POLICY "storage_company_isolation" ON storage.objects
  FOR ALL
  USING (bucket_id = 'company-documents' AND
         (storage.foldername(name))[1] = (auth.jwt() ->> 'company_id'));
```

---

## 5. Permission Model

### Partner Permissions (stored in `partners.permissions` JSONB array)

```
view_financials
enter_income
enter_expenses
upload_bills
initiate_payments
approve_payments
manage_inventory
manage_tasks
view_reports
manage_settings (owner only)
manage_partners (owner only)
```

### Permission Check in Edge Functions

```typescript
async function checkPermission(userId: string, permission: string) {
  const { data } = await supabase
    .from('partners')
    .select('permissions, role')
    .eq('user_id', userId)
    .single();

  if (data.role === 'owner') return true;  // Owner has all permissions
  return (data.permissions as string[]).includes(permission);
}
```

---

## 6. Financial Data Protection

1. Posted journal entries: immutable after posting.
2. Soft deletes only for master data (cows, batches, machines, suppliers, customers).
3. Financial records (bills, invoices, payments, journal entries) are NEVER hard-deleted.
4. Audit triggers on all financial tables log every change.
5. Balance sheet totals verified server-side before year close.

---

## 7. Audit Triggers

```sql
CREATE OR REPLACE FUNCTION audit_trigger_fn()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_logs (
    company_id, user_id, table_name, record_id,
    action, old_data, new_data, diff
  ) VALUES (
    COALESCE(NEW.company_id, OLD.company_id),
    auth.uid(),
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    TG_OP,
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END,
    CASE WHEN TG_OP = 'UPDATE' THEN
      jsonb_diff_val(to_jsonb(OLD), to_jsonb(NEW))
    END
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

Applied to: `journal_entries`, `payments`, `bills`, `invoices`, `approval_votes`, `partners`.

---

## 8. API Security

- All API calls authenticated with JWT Bearer token.
- CORS restricted to known frontend domains.
- Supabase PostgREST auto-applies RLS; no raw SQL exposed.
- Input validation using Zod before any database write.
- Numeric fields validated: no negative amounts where inappropriate.
- Idempotency keys stored and checked on payment/transaction endpoints.
