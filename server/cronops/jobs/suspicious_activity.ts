import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'suspicious_activity',
  description: 'Check for users with excessive follow activity in the last 5 minutes',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'security',
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT follower_id, count(*)::int AS follow_count
         FROM follows
         WHERE created_at > now() - interval '5 minutes'
         GROUP BY follower_id
         HAVING count(*) > 20`
      );
      const suspiciousUsers = result.rows;

      for (const row of suspiciousUsers) {
        await recordAnomaly('warn', 'excessive_follow_activity', 'users', row.follower_id, {
          follow_count: row.follow_count,
          window: '5 minutes',
        });
      }

      return { rowsAffected: suspiciousUsers.length, meta: { flagged_users: suspiciousUsers.length } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
