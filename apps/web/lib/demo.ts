/**
 * Demo Mode — read-only public access
 *
 * To DISABLE demo mode:
 *   1. workers/api/wrangler.toml  → DEMO_MODE = "false"
 *   2. .github/workflows/deploy.yml → NEXT_PUBLIC_DEMO_MODE: "false"
 *   3. Push to main — CI redeploys both Workers API and Pages.
 *
 * That's it. All existing auth is preserved and re-activates immediately.
 */

export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

/** Shared token passed as Bearer to the Workers API in demo mode.
 *  It is intentionally NOT a secret — it only permits GET requests. */
export const DEMO_TOKEN = process.env.NEXT_PUBLIC_DEMO_TOKEN ?? 'hrg-demo-ro-k9x2m5p8-2026';

/** Demo user object returned from getServerUser() in demo mode. */
export const DEMO_USER = {
  id: 'demo-user',
  email: 'demo@hrgroups.com',
  full_name: 'Demo Viewer',
  role: 'demo',
  company_id: 'comp-hrind-001',
  partner_id: null as string | null,
  avatar_url: null as string | null,
  permissions: [] as string[],
};
