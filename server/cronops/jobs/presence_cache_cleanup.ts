import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'presence_cache_cleanup',
  description: 'Prune stale presence session cache rows older than 1 hour',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'presence',
  handler: async () => {
    try {
      const result = await pool.query(
        `DELETE FROM presence_sessions_cache
         WHERE last_seen < now() - interval '1 hour'
         RETURNING id`
      );
      return {
        rowsAffected: result.rowCount ?? 0,
        meta: { stale_sessions_pruned: result.rowCount ?? 0 },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
