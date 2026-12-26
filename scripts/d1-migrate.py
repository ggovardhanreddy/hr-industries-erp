#!/usr/bin/env python3
"""
Apply D1 migrations safely and verify them.

Why: D1/SQLite has no `ADD COLUMN IF NOT EXISTS`. Migrations 0007-0009 use it, so
running them as-is fails and (with `|| true`) fails silently. This runner:
  1. pulls every `ALTER TABLE t ADD COLUMN IF NOT EXISTS <def>;` out of a file and
     runs it as a plain ADD COLUMN on its own (a "duplicate column" error = already applied),
  2. runs the rest of the file,
  3. verifies afterwards that every column and key table really exists, and exits non-zero if not.

Usage: d1-migrate.py <db-name> <migrations-dir> <file> [<file> ...]
Env:   WRANGLER (default "wrangler")
"""
import json, os, re, subprocess, sys, tempfile

WRANGLER = os.environ.get("WRANGLER", "wrangler").split()
ALTER_RE = re.compile(r"^[ \t]*ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?(.*?);",
                      re.IGNORECASE | re.MULTILINE | re.DOTALL)
TOLERATED = ("duplicate column", "already exists", "unique constraint")
KEY_TABLES = ["purchase_orders", "goods_receipts", "milk_sales", "backup_log",
              "daily_farm_closing", "cow_journal", "milk_withholding", "entity_photos",
              "admin_users", "admin_sessions", "admin_audit_log", "admin_login_attempts"]

errors, warnings = [], []


def d1(db, *args):
    p = subprocess.run(WRANGLER + ["d1", "execute", db, "--remote", "--yes", *args],
                       capture_output=True, text=True)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def main():
    db, mdir, files = sys.argv[1], sys.argv[2], sys.argv[3:]
    expected = []
    for f in files:
        sql = open(os.path.join(mdir, f), encoding="utf-8").read().replace("\r\n", "\n")
        alters = ALTER_RE.findall(sql)
        rest = ALTER_RE.sub("", sql)
        print(f"== {f}: {len(alters)} ALTER(s) split out")
        for table, coldef in alters:
            coldef = " ".join(coldef.split())
            rc, out = d1(db, "--command", f"ALTER TABLE {table} ADD COLUMN {coldef};")
            col = coldef.split()[0]
            expected.append((table, col))
            if rc != 0 and not any(t in out.lower() for t in TOLERATED):
                errors.append(f"{f}: ALTER {table}.{col} failed: {out.strip()[-300:]}")
        with tempfile.NamedTemporaryFile("w", suffix=".sql", delete=False, encoding="utf-8") as t:
            t.write(rest)
        rc, out = d1(db, "--file", t.name)
        os.unlink(t.name)
        if rc != 0:
            low = out.lower()
            # 0001-0006 are one-time bootstrap/seed files that are not re-runnable; they were applied
            # long ago, so a failure on re-run is a warning. The verification below is what gates the job.
            bootstrap = f[:4].isdigit() and int(f[:4]) <= 6
            ok = bootstrap or any(x in low for x in TOLERATED)
            (warnings if ok else errors).append(f"{f}: {out.strip()[-600:]}")
    # verification
    for table in sorted({t for t, _ in expected}):
        rc, out = d1(db, "--command", f"PRAGMA table_info({table});", "--json")
        try:
            names = {r["name"] for r in json.loads(out[out.index("["):])[0]["results"]}
        except Exception:
            errors.append(f"verify: could not read columns of {table}")
            continue
        for t, c in expected:
            if t == table and c not in names:
                errors.append(f"verify: column {table}.{c} is MISSING")
    for table in KEY_TABLES:
        rc, out = d1(db, "--command", f"SELECT name FROM sqlite_master WHERE type='table' AND name='{table}';", "--json")
        if f'"{table}"' not in out:
            errors.append(f"verify: table {table} is MISSING")
    for w in warnings:
        print(f"::warning::{w}")
    for e in errors:
        print(f"::error::{e}")
    print(f"done: {len(errors)} error(s), {len(warnings)} warning(s), {len(expected)} column(s) checked")
    sys.exit(1 if errors else 0)


main()
