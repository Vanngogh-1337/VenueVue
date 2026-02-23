import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'table_assignment_cleanup',
  description: 'Clear stale venue table assignments for guests who checked out or whose check-in expired',
  cronExpression: '*/10 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'venue_ops',
  handler: async () => {
    try {
      const result = await pool.query(
        `DELETE FROM venue_table_assignments
         WHERE check_in_id IS NOT NULL
           AND check_in_id NOT IN (
             SELECT id FROM check_ins WHERE status = 'active'
           )
         RETURNING id`
      );
      const staleNoCheckin = await pool.query(
        `DELETE FROM venue_table_assignments
         WHERE created_at < now() - interval '24 hours'
         RETURNING id`
      );
      const total = (result.rowCount ?? 0) + (staleNoCheckin.rowCount ?? 0);
      return {
        rowsAffected: total,
        meta: {
          expired_checkin_assignments: result.rowCount ?? 0,
          stale_24h_assignments: staleNoCheckin.rowCount ?? 0,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
