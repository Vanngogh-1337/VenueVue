import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'venue_orders_cleanup',
  description: 'Auto-cancel pending venue orders older than 2 hours',
  cronExpression: '*/15 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'venue_ops',
  handler: async () => {
    let totalAffected = 0;
    try {
      const stalePending = await pool.query(
        `UPDATE venue_orders SET status = 'cancelled'
         WHERE status = 'pending' AND created_at < now() - interval '2 hours'`
      );
      totalAffected += stalePending.rowCount ?? 0;

      return {
        rowsAffected: totalAffected,
        meta: {
          stale_pending_cancelled: stalePending.rowCount ?? 0,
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
