import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'notification_cleanup',
  description: 'Delete read notifications older than 30 days to keep DB lean',
  cronExpression: '0 3 * * *',
  timeoutMs: 60000,
  priority: 'P1',
  subsystem: 'notifications',
  handler: async () => {
    try {
      const result = await pool.query(`
        DELETE FROM notifications
        WHERE read = true AND created_at < now() - interval '30 days'
      `);
      const cleaned = result.rowCount ?? 0;
      if (cleaned > 0) console.log(`[NotificationCleanup] Deleted ${cleaned} old read notifications`);
      return { rowsAffected: cleaned, meta: { cleaned_count: cleaned } };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'notifications table does not exist' } };
      }
      console.error('[NotificationCleanup] Error:', err.message);
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
