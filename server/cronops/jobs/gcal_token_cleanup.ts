import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'gcal_token_cleanup',
  description: 'Prune orphaned Google Calendar tokens (deleted users) and log expired tokens',
  cronExpression: '0 4 * * *',
  timeoutMs: 30000,
  priority: 'P2',
  subsystem: 'auth',
  handler: async () => {
    let totalCleaned = 0;
    try {
      const orphaned = await pool.query(
        `DELETE FROM user_google_calendar_tokens
         WHERE user_id NOT IN (SELECT id FROM users)
         RETURNING id`
      );
      totalCleaned += orphaned.rowCount ?? 0;

      const expired = await pool.query(
        `SELECT count(*)::int AS cnt FROM user_google_calendar_tokens
         WHERE token_expiry IS NOT NULL AND token_expiry < now() - interval '30 days'`
      );
      const expiredCount = expired.rows[0]?.cnt ?? 0;

      return {
        rowsAffected: totalCleaned,
        meta: { orphaned_removed: totalCleaned, long_expired_tokens: expiredCount },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
