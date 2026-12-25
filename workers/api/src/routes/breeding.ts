import { Hono } from 'hono';
import { type Env, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

// Herd-wide breeding & calving overview built from cow_breeding_records.
// Recording events is done per cow (POST /dairy/cows/:id/breeding).

const breeding = new Hono<Env>();
breeding.use('*', authMiddleware);

breeding.get('/overview', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const co = user.company_id;
    const t = today();

    // A cow counts as expecting when its latest event is a confirmed pregnancy check or an insemination
    // newer than any calving / abortion, and an expected calving date is known.
    const expecting = await db
      .prepare(
        `SELECT c.id AS cow_id, COALESCE(c.name, c.cow_id) AS cow_label, c.ear_tag, b.expected_calving, b.event_type, b.event_date,
                CAST(julianday(b.expected_calving) - julianday(?) AS INTEGER) AS days_to_calving
         FROM cow_breeding_records b JOIN cows c ON c.id = b.cow_id
         WHERE b.company_id = ? AND b.expected_calving IS NOT NULL AND c.deleted_at IS NULL
           AND b.event_date = (SELECT MAX(x.event_date) FROM cow_breeding_records x WHERE x.cow_id = b.cow_id)
           AND b.event_type IN ('insemination','pregnancy_check')
           AND (b.event_type = 'insemination' OR b.pregnancy_confirmed = 1)
         ORDER BY b.expected_calving ASC LIMIT 100`,
      )
      .bind(t, co)
      .all<any>();

    const recent = await db
      .prepare(
        `SELECT b.id, b.event_type, b.event_date, b.bull_name, b.outcome, b.notes, c.id AS cow_id, COALESCE(c.name, c.cow_id) AS cow_label
         FROM cow_breeding_records b JOIN cows c ON c.id = b.cow_id
         WHERE b.company_id = ? ORDER BY b.event_date DESC, b.created_at DESC LIMIT 30`,
      )
      .bind(co)
      .all();

    const counts = await db
      .prepare(`SELECT event_type, COUNT(*) AS n FROM cow_breeding_records WHERE company_id = ? AND event_date >= date('now','-90 days') GROUP BY event_type`)
      .bind(co)
      .all<{ event_type: string; n: number }>();

    return c.json({
      success: true,
      data: {
        expecting: expecting.results,
        overdue: expecting.results.filter((r) => r.days_to_calving < 0),
        due_30_days: expecting.results.filter((r) => r.days_to_calving >= 0 && r.days_to_calving <= 30),
        recent_events: recent.results,
        last_90_days: Object.fromEntries(counts.results.map((r) => [r.event_type, r.n])),
      },
    });
  } catch (err) {
    console.error('GET /breeding/overview error:', err);
    return c.json({ success: false, error: 'Failed to load breeding overview' }, 500);
  }
});

export default breeding;
