import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { type Env } from './lib/db';

// Route imports
import authRoutes from './routes/auth';
import dashboardRoutes from './routes/dashboard';
import dairyRoutes from './routes/dairy';
import poultryRoutes from './routes/poultry';
import paperRoutes from './routes/paper';
import financeRoutes from './routes/finance';
import inventoryRoutes from './routes/inventory';
import tasksRoutes from './routes/tasks';
import documentsRoutes from './routes/documents';
import partnersRoutes from './routes/partners';
import employeesRoutes from './routes/employees';
import activitiesRoutes from './routes/activities';

const app = new Hono<Env>();

// ── Global CORS ───────────────────────────────────────────────────────────────
app.use(
  '*',
  cors({
    origin: (origin) => {
      if (!origin) return '*'; // curl / server-to-server
      // Exact allowed origins
      const allowed = [
        'https://hrgroups.reddivaripalli.com',
        'https://hrgroups.pages.dev',
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:3002',
      ];
      if (allowed.includes(origin)) return origin;
      // Allow any *.hrgroups.pages.dev preview deployment
      if (origin.endsWith('.hrgroups.pages.dev')) return origin;
      return null;
    },
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposeHeaders: ['X-Request-Id'],
    credentials: true,
    maxAge: 86400,
  }),
);

// ── Global error handler ──────────────────────────────────────────────────────
app.onError((err, c) => {
  console.error('Unhandled error:', err);
  return c.json(
    {
      success: false,
      error: err.message || 'Internal server error',
    },
    500,
  );
});

// ── 404 handler ───────────────────────────────────────────────────────────────
app.notFound((c) => {
  return c.json({ success: false, error: `Route not found: ${c.req.method} ${c.req.path}` }, 404);
});

// ── Demo mode: block ALL write operations (POST/PATCH/PUT/DELETE) ─────────────
// Runs BEFORE per-route authMiddleware, so we inspect the raw Bearer token
// directly — c.get('user') is not yet set at this point.
app.use('/api/v1/*', async (c, next) => {
  if (c.env.DEMO_MODE !== 'true') { await next(); return; }

  const authHeader = c.req.header('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  if (
    token === c.env.DEMO_TOKEN &&
    c.req.method !== 'GET' &&
    c.req.method !== 'OPTIONS'
  ) {
    return c.json(
      {
        success: false,
        error: '🔒 Demo Mode — write operations are disabled. Sign in to make changes.',
        demo: true,
      },
      403,
    );
  }
  await next();
});

// ── Health check (no auth) ────────────────────────────────────────────────────
app.get('/api/health', (c) => {
  return c.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'hrgroups-api',
    version: '1.0.0',
  });
});

// ── API v1 Routes ─────────────────────────────────────────────────────────────
app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/dashboard', dashboardRoutes);
app.route('/api/v1/dairy', dairyRoutes);
app.route('/api/v1/poultry', poultryRoutes);
app.route('/api/v1/paper', paperRoutes);
app.route('/api/v1/finance', financeRoutes);
app.route('/api/v1/inventory', inventoryRoutes);
app.route('/api/v1/tasks', tasksRoutes);
app.route('/api/v1/documents', documentsRoutes);
app.route('/api/v1/partners', partnersRoutes);
app.route('/api/v1/employees', employeesRoutes);
app.route('/api/v1/activities', activitiesRoutes);

export default app;
