import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'presence_expire_stale_rows',
  description: 'Expire stale presence rows older than 120s and delete rows older than 24h',
  cronExpression: '*/1 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'presence',
  handler: async () => {
    try {
      const expireResult = await pool.query(
        `UPDATE presence SET is_active = false WHERE updated_at < now() - interval '120 seconds' AND is_active = true`
      );
      const expiredCount = expireResult.rowCount ?? 0;

      const deleteResult = await pool.query(
        `DELETE FROM presence WHERE updated_at < now() - interval '24 hours'`
      );
      const deletedCount = deleteResult.rowCount ?? 0;

      return {
        rowsAffected: expiredCount + deletedCount,
        meta: {
          expired_count: expiredCount,
          deleted_count: deletedCount,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'presence table does not exist' } };
      }
      throw err;
    }
  },
});
