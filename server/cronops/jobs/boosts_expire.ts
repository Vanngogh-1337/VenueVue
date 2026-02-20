import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'boosts_expire',
  description: 'Expire venue boosts that have passed their end time',
  cronExpression: '*/1 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'boosts',
  handler: async () => {
    try {
      const result = await pool.query(
        `UPDATE venue_boosts SET status = 'ENDED', updated_at = now()
         WHERE status = 'ACTIVE' AND end_at IS NOT NULL AND end_at < now()`
      );
      const expired = result.rowCount ?? 0;
      return {
        rowsAffected: expired,
        meta: { expired_boosts: expired },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'venue_boosts table does not exist' } };
      }
      throw err;
    }
  },
});
