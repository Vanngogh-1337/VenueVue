import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'notifications_prune_seen',
  description: 'Delete read notifications older than 90 days',
  cronExpression: '0 4 * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'notifications',
  handler: async () => {
    try {
      const result = await pool.query(
        `DELETE FROM notifications
         WHERE read = true AND created_at < now() - interval '90 days'`
      );
      const pruned = result.rowCount ?? 0;
      return {
        rowsAffected: pruned,
        meta: { pruned_count: pruned },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'notifications table does not exist' } };
      }
      throw err;
    }
  },
});
