import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'pass_ttl_janitor',
  description: 'Clean expired dating passes that have passed their expiry time',
  cronExpression: '*/15 * * * *',
  timeoutMs: 15000,
  priority: 'P2',
  subsystem: 'presence',
  handler: async () => {
    try {
      const result = await pool.query(
        `DELETE FROM dating_passes
         WHERE expires_at IS NOT NULL AND expires_at < now()
         RETURNING id`
      );
      return {
        rowsAffected: result.rowCount ?? 0,
        meta: { expired_passes_removed: result.rowCount ?? 0 },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'dating_passes table not found' } };
      }
      throw err;
    }
  },
});
