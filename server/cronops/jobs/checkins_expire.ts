import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'checkins_expire',
  description: 'Expire active check-ins that have passed their end time or are older than 12 hours',
  cronExpression: '*/2 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'checkins',
  handler: async () => {
    try {
      const endAtResult = await pool.query(
        `UPDATE check_ins SET status = 'expired'
         WHERE id IN (
           SELECT id FROM check_ins
           WHERE status = 'active' AND end_at IS NOT NULL AND end_at < now()
           LIMIT 200
         )`
      );
      const endAtExpired = endAtResult.rowCount ?? 0;

      const staleResult = await pool.query(
        `UPDATE check_ins SET status = 'expired'
         WHERE id IN (
           SELECT id FROM check_ins
           WHERE status = 'active' AND created_at < now() - interval '12 hours'
           LIMIT 200
         )`
      );
      const staleExpired = staleResult.rowCount ?? 0;

      return {
        rowsAffected: endAtExpired + staleExpired,
        meta: {
          expired_by_end_at: endAtExpired,
          expired_by_staleness: staleExpired,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist') || err?.message?.includes('column')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'check_ins table or columns do not exist' } };
      }
      throw err;
    }
  },
});
