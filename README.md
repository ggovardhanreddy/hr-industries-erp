# HR Industries – Complete ERP Platform

A complete, production-ready private business ERP system for **HR Industries**, covering three industries under one centralized platform.

## Industries

| Industry | Name | Description |
|----------|------|-------------|
| 🐄 | **HR Farms** | Dairy – cow management, milk production, health |
| 🐓 | **Poultry Farm** | Batch management, egg collection, bird health |
| 📄 | **Paper Industry** | Machine management, production, maintenance |

---

## Applications

| App | Technology | Status |
|-----|-----------|--------|
| Web | Next.js 14 (App Router) | ✅ Phase 1 |
| Mobile | Flutter 3.x (Android + iOS) | ✅ Phase 1 |
| Backend | Supabase PostgreSQL + Edge Functions | ✅ Phase 1 |

---

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Flutter 3.x (for mobile)
- Supabase CLI (optional, for local dev)

### Web Application

```bash
# Install dependencies
cd hr-industries-erp
pnpm install

# Configure environment
cd apps/web
cp .env.local.example .env.local
# Edit .env.local with your Supabase credentials

# Start development server
pnpm dev
```

The web app will be available at http://localhost:3000

### Mobile Application

```bash
cd apps/mobile

# Configure
# Edit lib/core/config/app_config.dart with your Supabase URL and anon key
# Or use --dart-define at build time:

flutter run --dart-define=SUPABASE_URL=https://xxx.supabase.co \
            --dart-define=SUPABASE_ANON_KEY=your-anon-key
```

### Database Setup

```bash
# Install Supabase CLI
brew install supabase/tap/supabase

# Initialize local Supabase (or use your remote project)
supabase init
supabase start

# Run migrations
supabase db push

# Create your first company and owner account via the web app
```

---

## Architecture

```
hr-industries-erp/
├── apps/
│   ├── web/          # Next.js 14 (App Router)
│   └── mobile/       # Flutter
├── supabase/
│   ├── migrations/   # PostgreSQL schema
│   └── functions/    # Deno Edge Functions
├── packages/
│   └── types/        # Shared TypeScript types
└── docs/             # Architecture documentation
```

---

## Documentation

| Document | Description |
|----------|-------------|
| [System Architecture](docs/SYSTEM_ARCHITECTURE.md) | Overall system design |
| [Database Schema](docs/DATABASE_SCHEMA.md) | Complete table definitions |
| [Accounting Rules](docs/ACCOUNTING_RULES.md) | Double-entry accounting engine |
| [Approval Workflow](docs/APPROVAL_WORKFLOW.md) | Joint payment approval process |
| [Entity Relationships](docs/ENTITY_RELATIONSHIPS.md) | Cross-module data linking |
| [Security Specification](docs/SECURITY_SPECIFICATION.md) | RLS, permissions, audit |
| [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md) | 15-phase implementation plan |

---

## Key Features

### Financial Accounting
- Full double-entry accounting engine (Total Debit = Total Credit enforced)
- Chart of accounts seeded for all three industries
- Journal entries, general ledger, P&L, balance sheet
- Bills, invoices, partial payments
- Bank and cash management

### Joint Approval Workflow
- Every outgoing payment requires owner + partner approval
- Initiator cannot approve their own payment
- Race-condition-safe approval recording
- Complete audit trail of all votes

### Entity Profiles
Every important record has a full profile page linking to:
- Related financial records
- Tasks and activities
- Health/maintenance history
- Documents and attachments
- Audit history

### Industry Modules
- **Dairy**: Cow register, milk collection, health, breeding, grass/feed inventory
- **Poultry**: Batch management, egg collection, bird mortality, feed management
- **Paper**: Machine management, production records, downtime, maintenance

### Mobile Offline Support
- Operational drafts saved locally (milk records, egg collection, tasks)
- Sync queue with retry mechanism
- Conflict detection
- Financial postings always require server validation

---

## Security

- Row Level Security on all tables (company isolation)
- Service-role key never exposed to client
- Financial records immutable after posting
- Audit triggers on all financial tables
- Signed URLs for document storage (1-hour expiry)
- MFA supported for owner account

---

## Development Phases

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Architecture, authentication, company & partners | ✅ Complete |
| 2 | Database relationships, RLS, audit system | ✅ Complete |
| 3 | Double-entry accounting engine | ✅ Foundation |
| 4 | Income, expenses, bills & invoices | 🔄 In Progress |
| 5 | Bank, cash, payments, joint approvals | 🔄 In Progress |
| 6–15 | See [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | 📋 Planned |

---

## License

Private · HR Industries · All rights reserved
