/**
 * D1 database utilities
 */

export function generateId(): string {
  return crypto.randomUUID();
}

export function now(): string {
  return new Date().toISOString();
}

export function today(): string {
  return new Date().toISOString().split('T')[0];
}

/** Paginate helper */
export function paginate(
  page: number | undefined,
  limit: number | undefined,
): { limit: number; offset: number } {
  const l = Math.min(Number(limit) || 50, 200);
  const p = Math.max(Number(page) || 1, 1);
  return { limit: l, offset: (p - 1) * l };
}

/** D1 result types */
export type D1Row = Record<string, unknown>;

export interface D1ListResult<T> {
  results: T[];
  success: boolean;
  meta?: unknown;
}

export interface UserContext {
  id: string;
  email: string;
  role: string;
  company_id: string;
  partner_id: string | null;
}

/** Type for Hono environment bindings */
export type Env = {
  Bindings: {
    DB: D1Database;
    STORAGE: R2Bucket;
    SESSIONS: KVNamespace;
    JWT_SECRET: string;
    SITE_URL: string;
    /** "true" = login disabled: every request runs as the company owner. Set "false" to re-enable login. */
    COMPANY_ID?: string;
    /** Demo mode — set "true" to enable public read-only access */
    DEMO_MODE: string;
    /** Shared token used by the web app when DEMO_MODE is "true" */
    DEMO_TOKEN: string;
    /** Secret bearer token for internal cron endpoints */
    CRON_SECRET: string;
    /** Optional Cloudflare Workers AI binding. Absent = AI assist is simply unavailable. */
    AI?: { run(model: string, input: unknown): Promise<unknown> };
    /** Text model used to interpret OCR text. Configurable; availability must be checked in the Cloudflare dashboard. */
    AI_MODEL?: string;
  };
  Variables: {
    user: UserContext;
  };
};
