import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'notifications_compact_dedupe',
  description: 'Remove duplicate notifications of same type/user within recent window',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'notifications',
  handler: async () => {
    try {
      const result = await pool.query(
        `DELETE FROM notifications WHERE id IN (
           SELECT id FROM (
             SELECT id, ROW_NUMBER() OVER (
               PARTITION BY user_id, type, title ORDER BY created_at DESC
             ) as rn
             FROM notifications
             WHERE created_at > now() - interval '1 hour'
           ) sub WHERE rn > 1
         )`
      );
      const deduped = result.rowCount ?? 0;
      return {
        rowsAffected: deduped,
        meta: { deduped_count: deduped },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'notifications table does not exist' } };
      }
      throw err;
    }
  },
});
