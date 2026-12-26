import type { Context, Next } from 'hono';
import type { Env } from './db';

/**
 * Role permission matrix (enforced on the API, not just hidden in the UI).
 *
 * Today the database only stores `owner` and `partner` (partners.role CHECK). The other roles are
 * defined here so the matrix is ready; they take effect once those roles can be assigned.
 *
 * Actions: view, create, edit, archive, upload, approve, export
 */
export type Action = 'view' | 'create' | 'edit' | 'archive' | 'upload' | 'approve' | 'export';

const ALL: Action[] = ['view', 'create', 'edit', 'archive', 'upload', 'approve', 'export'];

export const PERMISSION_MATRIX: Record<string, Action[]> = {
  owner: ALL,
  partner: ALL,
  manager: ['view', 'create', 'edit', 'archive', 'upload', 'export'],
  supervisor: ['view', 'create', 'edit', 'upload'],
  vet: ['view', 'create', 'edit', 'upload'], // limited to health and medicine modules below
  operator: ['view', 'create', 'upload'],
};

const VET_MODULES = new Set(['health', 'medicine', 'cow']);

export function can(role: string | undefined, action: Action, module = 'general'): boolean {
  const allowed = PERMISSION_MATRIX[role ?? ''];
  if (!allowed || !allowed.includes(action)) return false;
  if (role === 'vet' && action !== 'view' && !VET_MODULES.has(module)) return false;
  return true;
}

/** Route-level guard. Returns 403 (never 404) when the role may not perform the action. */
export function requirePermission(action: Action, module = 'general') {
  return async (c: Context<Env>, next: Next) => {
    const user = c.get('user');
    if (!can(user?.role, action, module)) {
      return c.json({ success: false, error: `Your role (${user?.role ?? 'unknown'}) cannot ${action} ${module} records` }, 403);
    }
    await next();
  };
}
