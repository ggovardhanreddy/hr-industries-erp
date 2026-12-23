# HR Industries – Entity Relationships

## 1. Cross-Module Entity Links

Every important record is linked through explicit foreign keys and an optional entity link table for supplementary relationships.

---

## 2. Primary Relationship Chains

### 2.1 Dairy Chain

```
Cow
  ├── milk_records           → (revenue via invoice)
  ├── cow_health_records     → bills → payments → bank_account
  ├── cow_breeding_records   → (calves are new cows)
  ├── tasks                  → assigned employee
  ├── inventory_transactions → (feed/medicine consumption)
  ├── documents
  └── audit_logs

Grass / Feed
  ├── inventory_items        → category: grass | cattle_feed
  ├── inventory_transactions → (purchases, consumption, waste)
  ├── bills                  → suppliers → payments
  └── accounts               → expense account
```

### 2.2 Poultry Chain

```
Poultry Batch
  ├── poultry_bird_counts    → (mortality tracking)
  ├── egg_collections        → invoices → customers → payments
  ├── inventory_transactions → (feed consumption per batch)
  ├── tasks
  ├── documents
  └── audit_logs

Feed
  ├── inventory_items        → category: poultry_feed
  ├── inventory_transactions → (batch consumption)
  └── bills → suppliers → payments
```

### 2.3 Paper Chain

```
Paper Machine
  ├── paper_production       → (output records)
  ├── machine_maintenance    → (downtime, breakdowns)
  │     └── bills            → suppliers → payments
  ├── inventory_transactions → (raw material consumption)
  ├── tasks
  ├── documents
  └── audit_logs

Finished Goods
  ├── inventory_items        → category: finished_goods
  ├── inventory_transactions → (from production)
  └── invoices → customers → payments
```

---

## 3. Financial Relationship Chain

```
Bill (purchase)
  └── supplier_id    → Supplier profile
  └── invoice_lines  → Account mapping
  └── approval_requests → approval_votes
  └── payments       → bank_account
  └── journal_entry  → journal_lines → accounts
  └── documents      → attachments

Invoice (sales)
  └── customer_id    → Customer profile
  └── invoice_lines  → Account mapping
  └── payments       → bank_account
  └── journal_entry  → journal_lines → accounts

Payment
  └── payment_allocations → bills | invoices
  └── approval_requests   → approval_votes
  └── bank_account
  └── journal_entry
```

---

## 4. Entity Link Table (Supplementary)

For many-to-many and cross-module links that don't belong as foreign keys:

```sql
CREATE TABLE entity_links (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  source_type     TEXT NOT NULL,
  source_id       UUID NOT NULL,
  target_type     TEXT NOT NULL,
  target_id       UUID NOT NULL,
  link_type       TEXT NOT NULL,  -- related | caused_by | resulted_in
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, source_type, source_id, target_type, target_id)
);
```

Examples:
- Cow health record → linked to veterinary bill.
- Machine breakdown → linked to maintenance task → linked to spare part purchase bill.
- Poultry mortality spike → linked to health investigation task.

---

## 5. Universal Entity Resolution

A single TypeScript function resolves any entity type to its profile URL:

```typescript
function getEntityUrl(entityType: string, entityId: string): string {
  const routes: Record<string, string> = {
    cow:              `/dairy/cows/${entityId}`,
    poultry_batch:    `/poultry/batches/${entityId}`,
    paper_machine:    `/paper/machines/${entityId}`,
    supplier:         `/partners/suppliers/${entityId}`,
    customer:         `/partners/customers/${entityId}`,
    bill:             `/bills/${entityId}`,
    invoice:          `/invoices/${entityId}`,
    payment:          `/payments/${entityId}`,
    inventory_item:   `/inventory/${entityId}`,
    task:             `/tasks/${entityId}`,
  };
  return routes[entityType] ?? `/records/${entityType}/${entityId}`;
}
```

This function is used consistently across all UI components to make every related record clickable.

---

## 6. Entity Profile Tab Visibility Rules

| Tab               | Cow | Batch | Machine | Supplier | Customer | Bill | Payment | Task |
|-------------------|-----|-------|---------|----------|----------|------|---------|------|
| Overview          | ✓   | ✓     | ✓       | ✓        | ✓        | ✓    | ✓       | ✓    |
| Basic Details     | ✓   | ✓     | ✓       | ✓        | ✓        | ✓    | ✓       | ✓    |
| Activities/Tasks  | ✓   | ✓     | ✓       | ✓        | ✓        | -    | -       | ✓    |
| Production/Output | ✓   | ✓     | ✓       | -        | -        | -    | -       | -    |
| Health/Maintenance| ✓   | ✓     | ✓       | -        | -        | -    | -       | -    |
| Income            | ✓   | ✓     | ✓       | -        | ✓        | -    | -       | -    |
| Expenses          | ✓   | ✓     | ✓       | -        | -        | -    | -       | -    |
| Bills             | ✓   | ✓     | ✓       | ✓        | -        | -    | -       | -    |
| Inventory         | ✓   | ✓     | ✓       | -        | -        | -    | -       | -    |
| Documents         | ✓   | ✓     | ✓       | ✓        | ✓        | ✓    | ✓       | ✓    |
| Payments          | -   | -     | -       | ✓        | ✓        | ✓    | -       | -    |
| Audit History     | ✓   | ✓     | ✓       | ✓        | ✓        | ✓    | ✓       | ✓    |
