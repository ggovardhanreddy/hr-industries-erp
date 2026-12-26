#!/usr/bin/env node
/**
 * Secure provisioning of the three HR INDUSTRIES administrators.
 *
 *   node scripts/provision-admins.mjs                 # prompts (hidden input) for each password, applies to remote D1
 *   node scripts/provision-admins.mjs --only Hemanth  # (re)set one administrator
 *   node scripts/provision-admins.mjs --force-change  # require a password change at first sign-in
 *   node scripts/provision-admins.mjs --sql-only      # print the SQL (hashes only) instead of applying it
 *
 * Passwords can also come from ADMIN_PASSWORD_HEMANTH / ADMIN_PASSWORD_GOVARDHAN / ADMIN_PASSWORD_LOHITHA
 * (for a one-off shell session; do not put them in a file that is committed).
 *
 * Guarantees: only these three usernames can be created; passwords are never written to disk or logged;
 * only a salted PBKDF2-SHA256 hash is sent to the database; the temporary SQL file is mode 0600 and deleted.
 * Re-running for an existing administrator resets the password, clears any lockout and revokes their sessions.
 */
import { webcrypto as crypto } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ADMINS = ['Hemanth', 'Govardhan', 'Lohitha'];
const MIN_LEN = 4;
const MAX_LEN = 12;
const ITER = 100000; // Cloudflare Workers' PBKDF2 maximum

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const db = opt('--db', 'hrgroups-db');
const only = opt('--only');
const forceChange = flag('--force-change');
const sqlOnly = flag('--sql-only');

const hex = (b) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
export async function hashPassword(password) {
  const enc = new TextEncoder();
  const saltHex = hex(crypto.getRandomValues(new Uint8Array(16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(saltHex), iterations: ITER, hash: 'SHA-256' }, key, 256);
  return `pbkdf2:${ITER}:${saltHex}:${hex(bits)}`;
}

function promptHidden(label) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) return reject(new Error(`No TTY to prompt for ${label}. Set ADMIN_PASSWORD_${label.toUpperCase()} instead.`));
    process.stdout.write(`Password for ${label} (${MIN_LEN}-${MAX_LEN} characters, input hidden): `);
    let buf = '';
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    const onData = (ch) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off('data', onData); process.stdout.write('\n'); return resolve(buf); }
        if (c === '\u0003') { process.stdout.write('\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') buf = buf.slice(0, -1); else buf += c;
      }
    };
    process.stdin.on('data', onData);
  });
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

async function main() {
  const targets = only ? ADMINS.filter((a) => a.toLowerCase() === only.toLowerCase()) : ADMINS;
  if (!targets.length) { console.error(`--only must be one of: ${ADMINS.join(', ')}`); process.exit(2); }
  const stmts = [];
  for (const name of targets) {
    let pw = process.env[`ADMIN_PASSWORD_${name.toUpperCase()}`];
    if (!pw) pw = await promptHidden(name);
    if (pw.length < MIN_LEN || pw.length > MAX_LEN) { console.error(`Password for ${name} must be ${MIN_LEN} to ${MAX_LEN} characters.`); process.exit(2); }
    const id = 'adm-' + name.toLowerCase();
    const h = await hashPassword(pw);
    stmts.push(
      `INSERT INTO admin_users (id, username, display_name, password_hash, must_change_password) VALUES (${q(id)}, ${q(name)}, ${q(name)}, ${q(h)}, ${forceChange ? 1 : 0})
       ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash, must_change_password = excluded.must_change_password,
         failed_attempts = 0, locked_until = NULL, is_active = 1, updated_at = datetime('now');`,
      `UPDATE admin_sessions SET revoked_at = datetime('now') WHERE admin_id = ${q(id)} AND revoked_at IS NULL;`,
    );
  }
  const sql = stmts.join('\n') + '\n';
  if (sqlOnly) { process.stdout.write(sql); return; }

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hrg-admins-')), 'provision.sql');
  fs.writeFileSync(file, sql, { mode: 0o600 });
  try {
    const r = spawnSync(process.env.WRANGLER || 'npx', process.env.WRANGLER ? ['d1', 'execute', db, '--remote', '--yes', '--file', file] : ['wrangler', 'd1', 'execute', db, '--remote', '--yes', '--file', file], { stdio: 'inherit' });
    if (r.status !== 0) { console.error('wrangler failed; no accounts were changed.'); process.exit(r.status ?? 1); }
    console.log(`\nProvisioned: ${targets.join(', ')}. Passwords were hashed locally and never stored in plaintext.`);
  } finally {
    try { fs.rmSync(path.dirname(file), { recursive: true, force: true }); } catch { /* best effort */ }
  }
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });
