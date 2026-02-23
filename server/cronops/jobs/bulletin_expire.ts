import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'bulletin_expire',
  description: 'Expire regional bulletins past their expiration date',
  cronExpression: '*/30 * * * *',
  timeoutMs: 30000,
  priority: 'P2',
  subsystem: 'content',
  handler: async () => {
    try {
      const result = await pool.query(
        `UPDATE regional_bulletins SET status = 'expired'
         WHERE status = 'active'
           AND expires_at IS NOT NULL
           AND expires_at < now()`
      );
      return {
        rowsAffected: result.rowCount ?? 0,
        meta: { bulletins_expired: result.rowCount ?? 0 },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
