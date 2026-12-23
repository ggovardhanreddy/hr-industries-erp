# HR Industries – Development Roadmap

## Phase 1 – Architecture & Authentication ✅ IN PROGRESS
- [x] Monorepo setup (Turborepo + pnpm)
- [x] Documentation (all spec files)
- [ ] Supabase project setup
- [ ] Database migrations: companies, partners, auth
- [ ] RLS policies for core tables
- [ ] Supabase Auth configuration (MFA, invitations)
- [ ] Next.js web app: Login, Dashboard shell, Partner management
- [ ] Flutter mobile: Login, Dashboard shell
- [ ] Partner invitation flow (Edge Function)
- [ ] JWT custom claims (auth hook)

## Phase 2 – Database Relationships & Audit
- [ ] All remaining table migrations
- [ ] Foreign key constraints and indexes
- [ ] Audit log triggers on all financial tables
- [ ] Entity link table
- [ ] Soft delete patterns
- [ ] Database functions (stock calculation, balance calculation)

## Phase 3 – Double-Entry Accounting Engine
- [ ] Chart of accounts seeding (standard HR Industries accounts)
- [ ] Journal entry / journal lines tables
- [ ] Post journal entry Edge Function (with debit=credit validation)
- [ ] General ledger view
- [ ] Account balance view
- [ ] Trial balance query
- [ ] Web: Chart of accounts screen
- [ ] Web: Journal entry screen

## Phase 4 – Income, Expenses, Bills & Invoices
- [ ] Bills CRUD with approval trigger
- [ ] Invoice CRUD
- [ ] Invoice line items
- [ ] Bill-to-journal entry automation
- [ ] Invoice-to-journal entry automation
- [ ] Web: Bills list, Bill detail, New bill
- [ ] Web: Invoices list, Invoice detail, New invoice
- [ ] Document attachment (Supabase Storage)

## Phase 5 – Bank, Cash, Payments & Joint Approvals
- [ ] Bank accounts CRUD
- [ ] Initiate payment Edge Function
- [ ] Approve payment Edge Function (with row lock)
- [ ] Reject payment Edge Function
- [ ] Execute payment Edge Function (with journal entry)
- [ ] Payment allocations
- [ ] Web: Payments list, Payment detail, New payment
- [ ] Web: Approvals screen (pending, history)
- [ ] Web: Bank accounts and statements

## Phase 6 – Universal Entity Profile
- [ ] EntityDetailPage component (web)
- [ ] EntityDetailPage widget (mobile)
- [ ] Dynamic tab visibility based on entity type
- [ ] Entity URL resolver function
- [ ] Cross-module link navigation
- [ ] Recent records tracking
- [ ] Favorites system

## Phase 7 – Dairy Module
- [ ] Cows CRUD with profile
- [ ] Milk collection records
- [ ] Cow health records
- [ ] Breeding records
- [ ] Grass / feed inventory
- [ ] Dairy daily operations
- [ ] Dairy finance (revenue and expense accounts)
- [ ] Web: All dairy screens
- [ ] Mobile: All dairy screens

## Phase 8 – Poultry Module
- [ ] Poultry batch CRUD with profile
- [ ] Bird count daily records
- [ ] Egg collection records
- [ ] Poultry feed management
- [ ] Poultry health records
- [ ] Poultry finance
- [ ] Web: All poultry screens
- [ ] Mobile: All poultry screens

## Phase 9 – Paper Industry Module
- [ ] Machine master CRUD with profile
- [ ] Production records
- [ ] Downtime and maintenance records
- [ ] Raw material and finished goods inventory
- [ ] Paper finance
- [ ] Web: All paper screens
- [ ] Mobile: All paper screens

## Phase 10 – Inventory & Procurement
- [ ] Shared inventory engine
- [ ] Stock calculation from transactions
- [ ] Reorder level alerts
- [ ] Purchase receipts linked to bills
- [ ] Consumption records linked to entities
- [ ] Web: Inventory screens
- [ ] Mobile: Inventory screens

## Phase 11 – Tasks & Activities
- [ ] Task CRUD with entity linking
- [ ] Recurring task engine
- [ ] Task assignment
- [ ] Task completion with photo evidence
- [ ] Task verification workflow
- [ ] Overdue tracking
- [ ] Web: Tasks screens
- [ ] Mobile: Tasks screens

## Phase 12 – Notifications & Automation
- [ ] Notification table and triggers
- [ ] Push notification setup (FCM)
- [ ] Email notifications
- [ ] In-app notification center
- [ ] Real-time updates (Supabase Realtime)
- [ ] Daily summary automation

## Phase 13 – Reports & Analytics
- [ ] Company dashboard with charts
- [ ] Industry-specific dashboards
- [ ] P&L report
- [ ] Balance sheet
- [ ] Cash flow statement
- [ ] Custom date range reports
- [ ] Drill-down to source records
- [ ] Export to PDF / Excel

## Phase 14 – Mobile Offline Support
- [ ] Hive local storage setup
- [ ] Operational draft records (milk, tasks, egg collection)
- [ ] Sync queue with retry
- [ ] Idempotency keys on sync
- [ ] Conflict detection
- [ ] Sync status UI

## Phase 15 – Security, Testing & Deployment
- [ ] RLS policy audit
- [ ] Edge Function security review
- [ ] Vitest unit tests (web)
- [ ] Playwright E2E tests (web)
- [ ] Flutter widget and integration tests
- [ ] Permission boundary tests
- [ ] CI/CD pipelines (GitHub Actions)
- [ ] Production deployment guide
- [ ] Environment configuration guide
