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
// Dairy extension modules (migration 0007)
import calvesRoutes from './routes/calves';
import medicinesRoutes from './routes/medicines';
import feedRoutes from './routes/feed';
import cleaningRoutes from './routes/cleaning';
import dungRoutes from './routes/dung';
import closingRoutes from './routes/closing';
// Health monitoring + medicine schedules + notifications (migration 0008)
import healthRoutes from './routes/health';
import schedulesRoutes from './routes/schedules';
import notificationsRoutes from './routes/notifications';
// Journal / photos / ear-tag history (migration 0009)
import journalRoutes from './routes/journal';
import purchasingRoutes from './routes/purchasing';
import salesRoutes from './routes/sales';
import facilitiesRoutes from './routes/facilities';
import searchRoutes from './routes/search';
import breedingRoutes from './routes/breeding';
import backupRoutes from './routes/backup';
import mediaRoutes from './routes/media';
import recordsRoutes from './routes/records';
import approvalsRoutes from './routes/approvals';
import billingRoutes from './routes/billing';
import { accessControl, auditMutations, scrubPublicResponses, closedDayGuard, employeeRefGuard } from './middleware/access';
import { isAllowedOrigin } from './lib/origins';

const app = new Hono<Env>();

// ── Global CORS ───────────────────────────────────────────────────────────────
app.use(
  '*',
  cors({
    origin: (origin) => {
      if (!origin) return '*'; // curl / server-to-server
      if (isAllowedOrigin(origin)) return origin;
      return null;
    },
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token'],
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

// ── Access control: default-deny, admin session required for every mutation ──
app.use('/api/v1/*', accessControl);
app.use('/api/v1/*', scrubPublicResponses);
app.use('/api/v1/*', closedDayGuard);
app.use('/api/v1/*', employeeRefGuard);
app.use('/api/v1/*', auditMutations);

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
// Dairy extension modules (migration 0007)
app.route('/api/v1/dairy/calves', calvesRoutes);
app.route('/api/v1/medicines', medicinesRoutes);
app.route('/api/v1/feed', feedRoutes);
app.route('/api/v1/cleaning', cleaningRoutes);
app.route('/api/v1/dung', dungRoutes);

// Health monitoring + schedules + notifications (migration 0008)
app.route('/api/v1/health', healthRoutes);
app.route('/api/v1/schedules', schedulesRoutes);
app.route('/api/v1/notifications', notificationsRoutes);

app.route('/api/v1/closing', closingRoutes);
// Journal / notes / ear-tag history (migration 0009)
app.route('/api/v1/journal', journalRoutes);
// Purchasing, sales, facilities, search, breeding, backups (migration 0010)
app.route('/api/v1/purchasing', purchasingRoutes);
app.route('/api/v1/sales', salesRoutes);
app.route('/api/v1/facilities', facilitiesRoutes);
app.route('/api/v1/search', searchRoutes);
app.route('/api/v1/breeding', breedingRoutes);
app.route('/api/v1/backups', backupRoutes);
app.route('/api/v1/media', mediaRoutes);
app.route('/api/v1/records', recordsRoutes);
app.route('/api/v1/approval-items', approvalsRoutes);
app.route('/api/v1/billing', billingRoutes);

export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledEvent, env: Env['Bindings'], ctx: ExecutionContext) {
    const { handleCron } = await import('./cron');
    ctx.waitUntil(handleCron(event, env, ctx));
  },
};
