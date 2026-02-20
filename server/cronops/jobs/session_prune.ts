import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'session_prune',
  description: 'Delete expired sessions from the sessions table',
  cronExpression: '0 2 * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'security',
  handler: async () => {
    try {
      // Try with connect-pg-simple schema (sid, expire)
      const result = await pool.query(
        `DELETE FROM sessions WHERE sid IN (
           SELECT sid FROM sessions WHERE expire < now() LIMIT 1000
         )`
      );
      const rowsAffected = result.rowCount ?? 0;
      return { rowsAffected, meta: { pruned_sessions: rowsAffected } };
    } catch (err: any) {
      // Table might not exist or use different schema; try alternative column names
      try {
        const altResult = await pool.query(
          `DELETE FROM sessions WHERE id IN (
             SELECT id FROM sessions WHERE expires_at < now() LIMIT 1000
           )`
        );
        const rowsAffected = altResult.rowCount ?? 0;
        return { rowsAffected, meta: { pruned_sessions: rowsAffected, schema: 'alternative' } };
      } catch (altErr: any) {
        // Both attempts failed
        return { rowsAffected: 0, meta: { skipped: true, reason: altErr.message } };
      }
    }
  },
});
