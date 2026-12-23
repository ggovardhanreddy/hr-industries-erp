# HR Industries – System Architecture

## 1. Overview

HR Industries ERP is a private, multi-industry business management platform covering:

- **HR Farms** (Dairy)
- **Poultry Farm**
- **Paper Industry**

It provides a single centralized accounting engine, partner management system, approval workflow, inventory engine, task management, document management, notifications and reporting — accessible from Android, iOS and Web.

---

## 2. High-Level Architecture

```
┌────────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                           │
│  ┌──────────────────┐          ┌────────────────────────┐  │
│  │   Flutter App    │          │   Next.js Web App       │  │
│  │  (Android / iOS) │          │  (SSR + Client)         │  │
│  └────────┬─────────┘          └───────────┬────────────┘  │
└───────────┼────────────────────────────────┼───────────────┘
            │   HTTPS / WSS                  │   HTTPS / WSS
┌───────────▼────────────────────────────────▼───────────────┐
│                   SUPABASE PLATFORM                        │
│  ┌─────────────┐  ┌──────────────────┐  ┌───────────────┐  │
│  │  Auth       │  │  PostgREST API   │  │  Realtime     │  │
│  │  (JWT/MFA)  │  │  (auto REST)     │  │  (WebSocket)  │  │
│  └─────────────┘  └──────────────────┘  └───────────────┘  │
│  ┌─────────────┐  ┌──────────────────┐  ┌───────────────┐  │
│  │  Edge       │  │  PostgreSQL 15+  │  │  Storage      │  │
│  │  Functions  │  │  (Primary DB)    │  │  (Documents)  │  │
│  │  (Deno)     │  │                  │  │               │  │
│  └─────────────┘  └──────────────────┘  └───────────────┘  │
└────────────────────────────────────────────────────────────┘
```

---

## 3. Monorepo Structure

```
hr-industries-erp/
├── apps/
│   ├── web/                    # Next.js 14 (App Router)
│   │   ├── app/                # Pages and layouts
│   │   ├── components/         # Reusable UI components
│   │   ├── lib/                # Utilities, Supabase client
│   │   ├── hooks/              # React hooks
│   │   ├── stores/             # Zustand state stores
│   │   └── styles/             # Tailwind / global CSS
│   └── mobile/                 # Flutter
│       ├── lib/
│       │   ├── core/           # App config, routing, DI
│       │   ├── features/       # Feature modules
│       │   ├── shared/         # Shared widgets, utils
│       │   └── data/           # Repositories, Supabase client
│       └── test/
├── supabase/
│   ├── migrations/             # Numbered SQL migrations
│   ├── functions/              # Deno Edge Functions
│   └── seed/                   # Seed data scripts
├── packages/
│   ├── types/                  # Shared TypeScript types
│   ├── shared/                 # Shared business logic
│   └── validation/             # Zod schemas
├── docs/                       # All architecture documentation
├── .github/
│   └── workflows/              # CI/CD pipelines
├── package.json                # Workspace root
├── turbo.json                  # Turborepo config
└── README.md
```

---

## 4. Technology Stack

| Layer              | Technology                               |
|--------------------|------------------------------------------|
| Web Framework      | Next.js 14 (App Router, RSC)             |
| Mobile Framework   | Flutter 3.x                              |
| Database           | Supabase PostgreSQL 15                   |
| Auth               | Supabase Auth (JWT + MFA)                |
| File Storage       | Supabase Storage                         |
| Realtime           | Supabase Realtime (WebSocket)            |
| Edge Functions     | Supabase Edge Functions (Deno)           |
| State (Web)        | Zustand + React Query (TanStack)         |
| State (Mobile)     | Riverpod                                 |
| Styling (Web)      | Tailwind CSS + shadcn/ui                 |
| Monorepo           | Turborepo + pnpm workspaces              |
| Validation         | Zod (shared), dart_validation (mobile)   |
| Testing (Web)      | Vitest + Playwright                      |
| Testing (Mobile)   | Flutter Test                             |
| CI/CD              | GitHub Actions                           |
| Charts (Web)       | Recharts                                 |
| Charts (Mobile)    | fl_chart                                 |
| PDF (Web)          | react-pdf                                |
| Offline (Mobile)   | Hive + drift (SQLite)                    |

---

## 5. Authentication Architecture

```
User → Login Form
       → Supabase Auth (email/password)
       → Optional MFA (TOTP)
       → JWT issued (access_token + refresh_token)
       → User session stored

Partner Invitation Flow:
  Owner → invite_partner RPC → Supabase Auth invite → Email link
       → Partner sets password → MFA enrollment → Active partner
```

### JWT Claims (custom via auth hook)
```json
{
  "sub": "user-uuid",
  "company_id": "company-uuid",
  "role": "owner | partner",
  "partner_id": "partner-uuid",
  "permissions": ["approve_payments", "manage_settings"]
}
```

---

## 6. Data Isolation

- Every table has a `company_id` column.
- All RLS policies enforce `company_id = auth.jwt() -> 'company_id'`.
- Partners can only see data for their own company.
- No cross-company data leakage is possible through the API.

---

## 7. Industry Routing

Every financial and operational record has an `industry` field:

```sql
CREATE TYPE industry_type AS ENUM ('dairy', 'poultry', 'paper', 'shared');
```

This allows industry-filtered dashboards, reports and entity lookups.

---

## 8. Offline Architecture (Mobile)

```
Flutter App
  └── Offline Layer (Hive / Drift)
        ├── Draft Operational Records (tasks, milk, eggs)
        ├── Pending Sync Queue
        └── Conflict Resolver

  └── Online Layer (Supabase Client)
        ├── Sync pending queue on reconnect
        ├── Idempotency keys prevent duplicates
        └── Server validates and commits
```

Financial postings and approvals always require server-side validation. They are blocked in offline mode.

---

## 9. Edge Functions (Supabase Deno)

| Function                     | Purpose                                      |
|------------------------------|----------------------------------------------|
| `post-journal-entry`         | Validate and post balanced journal entries   |
| `initiate-payment`           | Create payment with approval workflow        |
| `approve-payment`            | Record approval vote with race protection    |
| `invite-partner`             | Send partner invitation email                |
| `close-financial-year`       | Year-end closing with balances forward       |
| `send-notifications`         | Dispatch push + email notifications          |
| `generate-report`            | Server-side report generation                |
| `reconcile-bank`             | Bank reconciliation processing               |

---

## 10. Security Principles

1. Service-role key never sent to client.
2. All destructive operations go through RPC functions with server-side permission checks.
3. Posted journal entries are immutable — reversals create new entries.
4. Financial tables have audit triggers.
5. Document storage uses signed URLs with expiry.
6. MFA enforced for owner account.
7. Rate limiting on auth endpoints.
8. Idempotency keys on all payment submissions.
