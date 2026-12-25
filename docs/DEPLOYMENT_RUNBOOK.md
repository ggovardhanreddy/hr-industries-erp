# Deployment Runbook

*Last updated: 2026-12-25*

---

## 1. Architecture Overview

All deployments are automated via **GitHub Actions**. There is no manual deployment step for routine releases.

```
Developer → git push origin main → GitHub Actions → 4 jobs run in parallel:
  1. Workers API deploy
  2. D1 database migrations
  3. Next.js web app (Cloudflare Pages)
  4. Android APK build
```

> ⚠️ **Warning:** There is no staging environment. All pushes to `main` deploy directly to production.

---

## 2. Routine Deploy

### Standard Release Process

```bash
# 1. Work on a feature branch
git checkout -b feature/my-feature

# 2. Make changes, commit
git add .
git commit -m 'feat: add my feature'

# 3. Push branch and open PR
git push origin feature/my-feature
# → Open PR on GitHub

# 4. Get review and merge to main
# GitHub Actions runs automatically on merge

# 5. Monitor deployment
# → Check GitHub Actions tab for job status
```

### CI Jobs — What Each Does

#### Job 1: Deploy Workers API
```yaml
# Triggered on push to main
runs-on: ubuntu-latest
steps:
  - checkout
  - npm ci (workers/api/)
  - npx wrangler deploy
```
- Deploys to: `hrgroups-api.govardhan-reddy-g-94.workers.dev`
- Duration: ~2 minutes

#### Job 2: D1 Database Migrations
```yaml
steps:
  - npx wrangler d1 migrations apply hrgroups-db --remote
```
- Applies all unapplied migrations in `db/migrations/` sequentially
- Migrations are applied in filename order (0001, 0002, ... 0009, etc.)
- **This is irreversible** — migrations cannot be rolled back automatically
- Duration: ~1 minute per migration file

#### Job 3: Web App (Cloudflare Pages)
```yaml
steps:
  - npm ci (apps/web/)
  - npm run build
  - Upload to Cloudflare Pages
```
- Deploys to: `hrgroups.pages.dev`
- Preview deployments created for every PR (at `<hash>.hrgroups.pages.dev`)
- Duration: ~4 minutes

#### Job 4: Android APK Build
```yaml
steps:
  - Setup Flutter 3.27.1
  - flutter pub get
  - flutter build apk --release
  - Upload APK as GitHub Actions artifact
```
- APK available for download from GitHub Actions run artifacts
- Duration: ~8 minutes

---

## 3. GitHub Secrets Required

These must be set in **GitHub Settings → Secrets and Variables → Actions**:

| Secret Name | Description | How to Get |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | API token with Workers/Pages/D1 write permissions | Cloudflare Dashboard → API Tokens |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID | Cloudflare Dashboard → right sidebar |

**Verify secrets are set:**
```bash
# In GitHub: Settings → Secrets → check both are present
# (Cannot read values, only confirm existence)
```

---

## 4. Workers Secrets (Production)

These are stored in Cloudflare (not GitHub) and must be set via Wrangler:

```bash
cd workers/api

# Set JWT signing secret (do this once, then never again unless rotating)
wrangler secret put JWT_SECRET
# → Enter the secret value when prompted (use a strong random string)

# Verify it's set
wrangler secret list
# Should show: JWT_SECRET
```

---

## 5. Manual Migration (Emergency)

If a migration needs to be run manually (e.g., CI failed mid-migration):

```bash
cd workers/api

# Apply all pending migrations to production
wrangler d1 migrations apply hrgroups-db --remote

# Apply a specific migration file
wrangler d1 execute hrgroups-db --remote --file=../../db/migrations/0009_journal_closing_eartag.sql

# Check current migration status
wrangler d1 migrations list hrgroups-db --remote
```

> ⚠️ Always test migration SQL locally first:
```bash
# Test locally (creates a local D1 SQLite file)
wrangler d1 migrations apply hrgroups-db --local
wrangler d1 execute hrgroups-db --local --command "SELECT COUNT(*) FROM calves"
```

---

## 6. Check Production Health

### API Health Check
```bash
curl https://hrgroups-api.govardhan-reddy-g-94.workers.dev/api/health
# Expected: { "success": true, "status": "ok" }
```

### Check D1 database
```bash
wrangler d1 execute hrgroups-db --remote --command "SELECT COUNT(*) as cow_count FROM cows"
wrangler d1 execute hrgroups-db --remote --command "SELECT COUNT(*) as table_count FROM sqlite_master WHERE type='table'"
```

### Check Cloudflare Workers Dashboard
1. Go to https://dash.cloudflare.com
2. Workers & Pages → hrgroups-api
3. Check: Requests, Errors, CPU time graphs

### Check Pages Deployment
1. Go to https://dash.cloudflare.com
2. Workers & Pages → hrgroups
3. Latest deployment status should be "Active"

---

## 7. How to Rollback

### Option A: Revert a Commit (Recommended)

```bash
# Find the commit hash to revert to
git log --oneline -10

# Revert the bad commit
git revert <bad-commit-hash>
git push origin main
# GitHub Actions re-deploys automatically
```

### Option B: Rollback Workers to Previous Version

```bash
# In Cloudflare Dashboard:
# Workers & Pages → hrgroups-api → Deployments
# → Click on a previous deployment → "Rollback to this deployment"

# Or via CLI (rollback to previous Worker version):
wrangler deployments rollback
```

### Database Rollback
> ⚠️ **D1 migrations cannot be automatically rolled back.** Each migration should have a corresponding rollback script if needed.

For emergency rollback:
```bash
# 1. Write a manual "undo" migration
# e.g., db/migrations/0010_rollback_0009.sql

# 2. Apply it
wrangler d1 execute hrgroups-db --remote --file=db/migrations/0010_rollback_0009.sql
```

---

## 8. Adding a New Migration

```bash
# 1. Create the migration file
# Name format: NNNN_description.sql (e.g., 0010_add_something.sql)
touch db/migrations/0010_add_something.sql

# 2. Write your SQL
# Always use IF NOT EXISTS for CREATE TABLE
# Always use IF NOT EXISTS for ALTER TABLE ADD COLUMN

# 3. Test locally
wrangler d1 migrations apply hrgroups-db --local

# 4. Commit and push
git add db/migrations/0010_add_something.sql
git commit -m 'db: migration 0010 — add something'
git push origin feature/my-feature
# → PR → merge → CI applies migration automatically
```

---

## 9. Environment Configuration Summary

| Property | Value |
|---|---|
| Workers API URL | `https://hrgroups-api.govardhan-reddy-g-94.workers.dev` |
| Web App URL | `https://hrgroups.pages.dev` |
| Custom Domain (planned) | `https://hrgroups.reddivaripalli.com` |
| D1 Database | `hrgroups-db` (ID: d056876a-733b-41df-83e8-eec0058c79bd) |
| R2 Bucket | `hrgroups-storage` |
| KV Namespace | `SESSIONS` (ID: 1e2c864bd20c4df8a68d4c400f242e92) |
| Compatibility Date | `2024-09-23` |
| Node compat flag | `nodejs_compat` |

---

## 10. First-Time Setup (New Developer)

```bash
# 1. Clone repository
git clone https://github.com/ggovardhanreddy/hr-industries-erp.git
cd hr-industries-erp

# 2. Install Wrangler globally
npm install -g wrangler

# 3. Authenticate with Cloudflare
wrangler login

# 4. Install Workers API dependencies
cd workers/api && npm install

# 5. Create local D1 database and run migrations
wrangler d1 create hrgroups-db --local
wrangler d1 migrations apply hrgroups-db --local

# 6. Install web app dependencies
cd ../../apps/web && npm install

# 7. Start local development
# Terminal 1: Workers API
cd workers/api && wrangler dev --local

# Terminal 2: Web App
cd apps/web && npm run dev
```
