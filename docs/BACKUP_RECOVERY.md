# Backup and Recovery

*Last updated: 2026-12-25*

---

## ⚠️ IMPORTANT DISCLAIMER

> **Backup has NOT been independently tested.** The procedures described below are based on Cloudflare's documentation and tooling. The restore procedure has not been validated against this specific database. A backup test must be performed before relying on any recovery procedure in an emergency.

---

## 1. D1 Database Backup

### Cloudflare Automated Snapshots

Cloudflare takes automated snapshots of D1 databases. These are **not user-controlled** and are managed entirely by Cloudflare.

| Property | Detail |
|---|---|
| Snapshot frequency | Cloudflare-managed (not user-configurable at free/paid tier) |
| Retention period | Cloudflare-defined (check current Cloudflare D1 SLA) |
| Access | Via Cloudflare support ticket (not self-serve) |
| Point-in-time restore | Requires contacting Cloudflare support |

> **Limitation:** You cannot initiate a D1 point-in-time restore yourself. If data corruption occurs, you must contact Cloudflare support with the database ID and desired restore timestamp.

---

### Manual D1 Export (Recommended Practice)

Export the entire D1 database to a SQL dump:

```bash
# Export to a local SQL file
wrangler d1 export hrgroups-db --output backup.sql --remote

# Example output file name with date
wrangler d1 export hrgroups-db --output "backup-$(date +%Y%m%d).sql" --remote
```

**What this produces:**
- A SQL dump file with all `CREATE TABLE` statements and all data as `INSERT INTO` statements
- Can be used to restore to a new D1 database

**Recommended schedule:**
- Run manually before any major migration
- Run weekly as a scheduled export (e.g., via a GitHub Actions cron job)

---

### Export to GitHub Actions (Automated Schedule — ❌ Not Yet Set Up)

```yaml
# .github/workflows/backup.yml (PLANNED, not yet created)
on:
  schedule:
    - cron: '0 2 * * 0'  # Every Sunday at 2AM UTC
jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm install -g wrangler
      - run: wrangler d1 export hrgroups-db --output backup-${{ github.run_id }}.sql --remote
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
      - uses: actions/upload-artifact@v4
        with:
          name: db-backup-${{ github.run_id }}
          path: backup-*.sql
          retention-days: 90
```

---

## 2. R2 Storage Backup

R2 object storage (photos, documents) is **not automatically backed up**.

### Manual R2 Export

```bash
# List all objects in bucket
wrangler r2 object list hrgroups-storage

# Download a specific object
wrangler r2 object get hrgroups-storage/photos/cow-uuid.jpg --file local-cow-photo.jpg

# Bulk download (requires custom script — not built in):
# Use the R2 S3-compatible API with rclone or aws-cli
rclone sync r2:hrgroups-storage ./local-r2-backup/
```

### R2 Backup Considerations

| Item | Detail |
|---|---|
| Auto-backup | ❌ Not available — manual only |
| Object versioning | Not enabled — overwritten files are lost |
| Recommended approach | Weekly rclone sync to a separate bucket or local storage |
| Priority | Medium — R2 stores photos and documents; loss would be inconvenient but not catastrophic if cows/records are intact in D1 |

---

## 3. Recovery Procedures

### Scenario A: Accidental Data Deletion (Soft-Deleted Records)

Most records support **soft delete** (`deleted_at` column). Recovery is straightforward:

```bash
# Example: Recover a soft-deleted cow
wrangler d1 execute hrgroups-db --remote --command \
  "UPDATE cows SET deleted_at = NULL WHERE id = 'cow-uuid'"
```

---

### Scenario B: Restore from D1 Export Dump

If you have a `.sql` backup file:

```bash
# 1. Create a new D1 database (or use existing)
wrangler d1 create hrgroups-db-restored

# 2. Apply the backup dump
wrangler d1 execute hrgroups-db-restored --remote --file=backup-20261220.sql

# 3. Update wrangler.toml to point to new database
# Change: database_id = "new-database-id"

# 4. Redeploy workers
wrangler deploy
```

---

### Scenario C: D1 Point-in-Time Restore (via Cloudflare Support)

1. Note the timestamp of when data was lost
2. Go to [Cloudflare Support](https://support.cloudflare.com)
3. Submit ticket with:
   - Account ID: (from Cloudflare dashboard)
   - Database name: `hrgroups-db`
   - Database ID: `d056876a-733b-41df-83e8-eec0058c79bd`
   - Desired restore timestamp (UTC)
   - Description of issue

> **SLA:** Cloudflare support response time varies. Do not rely on this for sub-hour recovery.

---

### Scenario D: Complete Recovery from Backup

If production D1 is fully lost:

```bash
# 1. Export latest backup (if available)
wrangler d1 export hrgroups-db --output backup.sql --remote

# 2. Create fresh D1 database
wrangler d1 create hrgroups-db-new

# 3. Apply backup SQL
wrangler d1 execute hrgroups-db-new --remote --file=backup.sql

# 4. Update wrangler.toml with new database_id
# Update [[d1_databases]] section

# 5. Deploy workers with new binding
wrangler deploy
```

---

## 4. Backup Test Status

| Test | Status | Last Tested | Notes |
|---|---|---|---|
| `wrangler d1 export` command works | ❌ Not tested | Never | Must be validated |
| SQL dump is valid and importable | ❌ Not tested | Never | Must do a restore drill |
| R2 rclone sync | ❌ Not tested | Never | Must be validated |
| Recovery from backup SQL | ❌ Not tested | Never | Critical gap |

> **Action Required:** A backup and restore drill must be performed before the first production use with real farm data. Steps:
> 1. Run `wrangler d1 export` on the current database
> 2. Create a temporary D1 database
> 3. Import the backup SQL into the temporary database
> 4. Verify row counts match the original

---

## 5. Data Retention Policy

| Data Type | Retention | Soft Delete? |
|---|---|---|
| Cows | Indefinite | ✅ |
| Calves | Indefinite | ✅ |
| Milk records | Indefinite | ❌ (not soft deleted) |
| Health records | Indefinite | ❌ |
| Medicine administrations | Indefinite | ❌ IMMUTABLE |
| Journal entries | 7 years (legal requirement) | ❌ Reversals only |
| Audit logs | Indefinite | ❌ |
| Employees | Indefinite (legal: 2 years post-termination) | ✅ |
| Notifications | 90 days (suggested) | ❌ |
| Cleaning logs | 1 year | ❌ |

---

## 6. Recovery Time Objectives (RTO) and Recovery Point Objectives (RPO)

| Scenario | Estimated RTO | Estimated RPO |
|---|---|---|
| Workers API crash / restart | Seconds (Cloudflare auto-restart) | 0 (no data stored in Workers) |
| Accidental soft-delete recovery | Minutes (manual SQL update) | 0 (record still exists) |
| Restore from yesterday's export | 30–60 minutes | 1 day data loss |
| Cloudflare support restore | Hours to days | Depends on snapshot frequency |
| Total rebuild from backup SQL | 2–4 hours | Depends on export freshness |

---

## 7. Backup Checklist

Run this checklist monthly:

- [ ] Run `wrangler d1 export hrgroups-db --output backup-YYYYMM.sql --remote`
- [ ] Verify backup file size is non-zero and reasonable
- [ ] Store backup in a secure location (encrypted cloud storage or local encrypted drive)
- [ ] Optionally: test import into a temporary database
- [ ] Check R2 bucket inventory for important files
- [ ] Review Cloudflare D1 dashboard for any warnings
