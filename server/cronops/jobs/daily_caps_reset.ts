import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'daily_caps_reset',
  description: 'Reset daily usage counters (likes, matches) for all users',
  cronExpression: '0 0 * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'matching',
  handler: async () => {
    try {
      const result = await pool.query(
        `UPDATE users SET daily_likes_used = 0, daily_matches_used = 0
         WHERE daily_likes_used > 0 OR daily_matches_used > 0`
      );
      return {
        rowsAffected: result.rowCount ?? 0,
        meta: { users_reset: result.rowCount ?? 0 },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist') || err?.message?.includes('column')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'daily_likes_used/daily_matches_used columns do not exist' } };
      }
      throw err;
    }
  },
});
