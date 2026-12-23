/**
 * HR Industries – Seed Users & Company
 * Creates company, 3 fixed users, partner records, seeds chart of accounts
 */

const SUPABASE_URL = 'https://dqknufyhntmxamdcdoze.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxa251ZnlobnRteGFtZGNkb3plIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5ODAyNDUxOCwiZXhwIjoyMTEzNjAwNTE4fQ.CMAfYvU9HcBBwhurP7xqhODQZ2G5pMQ86rBypCwLIhI';

const headers = {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
  'apikey': SERVICE_ROLE_KEY,
  'Prefer': 'return=representation',
};

// ─── Users ───────────────────────────────────────────────────────────────────
const USERS = [
  {
    full_name: 'Hemanth Reddy',
    email: 'hemanth@hrindustries.in',
    password: 'HR@2027',
    role: 'owner',           // Super Admin / Owner
    permissions: ['initiate_payments', 'approve_payments', 'manage_partners',
                  'view_financials', 'manage_inventory', 'manage_settings'],
  },
  {
    full_name: 'Lohitha K',
    email: 'lohitha@hrindustries.in',
    password: 'KL@2027',
    role: 'partner',
    permissions: ['initiate_payments', 'approve_payments', 'view_financials', 'manage_inventory'],
  },
  {
    full_name: 'Govardhan Reddy',
    email: 'govardhan@hrindustries.in',
    password: 'GR@2027',
    role: 'partner',
    permissions: ['initiate_payments', 'approve_payments', 'view_financials', 'manage_inventory'],
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
async function supabasePost(path, body) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`POST ${path} → ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

async function supabaseGet(path) {
  const res = await fetch(`${SUPABASE_URL}${path}`, { headers });
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return res.json();
}

async function rpc(fn, params = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`RPC ${fn} → ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

// ─── Main ────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n🏭  HR Industries – Seeding Users & Company\n');

  // 1. Create Company
  console.log('1️⃣  Creating company: HR Industries...');
  let company;
  const existing = await fetch(`${SUPABASE_URL}/rest/v1/companies?name=eq.HR Industries&select=id,name`, { headers });
  const existingData = await existing.json();
  if (existingData.length > 0) {
    company = existingData[0];
    console.log(`   ↳ Already exists: ${company.id}`);
  } else {
    const created = await supabasePost('/rest/v1/companies', {
      name: 'HR Industries',
      legal_name: 'HR Industries Group',
      address: 'India',
      country: 'India',
      currency: 'INR',
      financial_year_start: 4,
      timezone: 'Asia/Kolkata',
      settings: { industries: ['dairy', 'poultry', 'paper'] },
    });
    company = Array.isArray(created) ? created[0] : created;
    // If no id returned, fetch it
    if (!company?.id) {
      const fetched = await fetch(`${SUPABASE_URL}/rest/v1/companies?name=eq.HR Industries&select=id,name`, { headers });
      const fetchedData = await fetched.json();
      company = fetchedData[0];
    }
    console.log(`   ✅ Created: ${company.id}`);
  }

  // 2. Create Auth Users + Partner Records
  for (const user of USERS) {
    console.log(`\n2️⃣  Creating user: ${user.full_name} (${user.email})...`);

    // Check if auth user already exists
    let authUser;
    try {
      const listRes = await fetch(
        `${SUPABASE_URL}/auth/v1/admin/users?email=${encodeURIComponent(user.email)}`,
        { headers }
      );
      const listData = await listRes.json();
      const found = listData?.users?.find(u => u.email === user.email);
      if (found) {
        authUser = found;
        console.log(`   ↳ Auth user already exists: ${authUser.id}`);
        // Update password to ensure it matches
        await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${authUser.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ password: user.password }),
        });
        console.log(`   ↳ Password updated`);
      }
    } catch (_) {}

    if (!authUser) {
      const created = await supabasePost('/auth/v1/admin/users', {
        email: user.email,
        password: user.password,
        email_confirm: true,          // Skip email verification
        user_metadata: {
          full_name: user.full_name,
          avatar_initials: user.full_name.split(' ').map(n => n[0]).join(''),
        },
      });
      authUser = created;
      console.log(`   ✅ Auth user created: ${authUser.id}`);
    }

    // Check if partner record exists
    const partnerCheck = await fetch(
      `${SUPABASE_URL}/rest/v1/partners?user_id=eq.${authUser.id}&company_id=eq.${company.id}&select=id`,
      { headers }
    );
    const partnerData = await partnerCheck.json();

    if (partnerData.length > 0) {
      console.log(`   ↳ Partner record already exists`);
    } else {
      await supabasePost('/rest/v1/partners', {
        company_id: company.id,
        user_id: authUser.id,
        name: user.full_name,
        email: user.email,
        role: user.role,
        permissions: user.permissions,
        status: 'active',
        joined_at: new Date().toISOString(),
      });
      console.log(`   ✅ Partner record created (role: ${user.role})`);
    }
  }

  // 3. Seed Chart of Accounts
  console.log('\n3️⃣  Seeding chart of accounts...');
  try {
    await rpc('seed_chart_of_accounts', { p_company_id: company.id });
    console.log('   ✅ Chart of accounts seeded (60+ accounts)');
  } catch (e) {
    if (e.message.includes('unique') || e.message.includes('duplicate')) {
      console.log('   ↳ Chart of accounts already seeded');
    } else {
      console.error('   ⚠️  Chart of accounts:', e.message);
    }
  }

  // ─── Summary ───────────────────────────────────────────────────────────────
  console.log('\n' + '─'.repeat(60));
  console.log('🎉  Seeding complete!\n');
  console.log('  Company : HR Industries');
  console.log(`  ID      : ${company.id}\n`);
  console.log('  LOGIN CREDENTIALS:');
  console.log('  ┌─────────────────────┬───────────────────────────────┬──────────┬──────────┐');
  console.log('  │ Name                │ Email                         │ Password │ Role     │');
  console.log('  ├─────────────────────┼───────────────────────────────┼──────────┼──────────┤');
  for (const u of USERS) {
    console.log(`  │ ${u.full_name.padEnd(19)} │ ${u.email.padEnd(29)} │ ${u.password.padEnd(8)} │ ${u.role.padEnd(8)} │`);
  }
  console.log('  └─────────────────────┴───────────────────────────────┴──────────┴──────────┘');
  console.log('\n  🌐  Web app: http://localhost:3000');
  console.log('  📊  Supabase: https://supabase.com/dashboard/project/dqknufyhntmxamdcdoze\n');
}

main().catch(err => {
  console.error('\n❌ Error:', err.message);
  process.exit(1);
});
