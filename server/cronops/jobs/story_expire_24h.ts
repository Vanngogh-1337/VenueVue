import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'story_expire_24h',
  description: 'Expire stories older than 24 hours by setting visibility to expired',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'media',
  handler: async () => {
    try {
      const result = await pool.query(
        `UPDATE stories SET visibility = 'expired'
         WHERE visibility != 'expired' AND created_at < now() - interval '24 hours'
         LIMIT 200`
      );
      const rowsAffected = result.rowCount ?? 0;
      return { rowsAffected, meta: { expired_stories: rowsAffected } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
