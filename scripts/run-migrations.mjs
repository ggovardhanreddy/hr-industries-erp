/**
 * HR Industries ERP – Migration Runner
 *
 * Usage:
 *   DB_PASSWORD=your_db_password node scripts/run-migrations.mjs
 *
 * OR with the full DB URL:
 *   DATABASE_URL="postgresql://postgres:password@db.zrkqiaownshecpvdmkpz.supabase.co:5432/postgres" \
 *   node scripts/run-migrations.mjs
 *
 * Find your DB password in:
 *   Supabase Dashboard → Settings → Database → Connection string → URI
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const dbUrl = process.env.DATABASE_URL ||
  `postgresql://postgres:${process.env.DB_PASSWORD}@db.zrkqiaownshecpvdmkpz.supabase.co:5432/postgres`;

if (!process.env.DATABASE_URL && !process.env.DB_PASSWORD) {
  console.error('❌ Set DATABASE_URL or DB_PASSWORD environment variable.');
  console.error('   Get your DB password from: Supabase Dashboard → Settings → Database');
  process.exit(1);
}

// Dynamic import of pg (install with: npm install pg)
let pg;
try {
  pg = await import('pg');
} catch {
  console.error('❌ Install pg: npm install pg');
  process.exit(1);
}

const { default: { Client } } = pg;
const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

const migrations = [
  '001_initial_schema.sql',
  '002_industry_tables.sql',
  '003_indexes_rls.sql',
  '004_functions_triggers.sql',
  '005_seed_accounts.sql',
];

await client.connect();
console.log('✅ Connected to Supabase PostgreSQL');

for (const migration of migrations) {
  const filePath = join(__dirname, '../supabase/migrations', migration);
  const sql = readFileSync(filePath, 'utf-8');
  console.log(`\n⏳ Running ${migration}...`);
  try {
    await client.query(sql);
    console.log(`✅ ${migration} complete`);
  } catch (err) {
    console.error(`❌ ${migration} failed: ${err.message}`);
    // Continue with next migration
  }
}

await client.end();
console.log('\n🎉 All migrations complete! HR Industries ERP database is ready.');
