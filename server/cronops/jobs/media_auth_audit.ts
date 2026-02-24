import { registerJob } from '../registry';
import { pool } from '../../db';
import { writeHealthSnapshot } from '../report';

registerJob({
  jobKey: 'media_auth_audit',
  description: 'Check for recent failed upload attempts by querying system_health_snapshots for media-related failures in the last hour',
  cronExpression: '*/10 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'media',
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT count(*)::int AS fail_count FROM system_health_snapshots
         WHERE subsystem = 'media' AND severity IN ('warn','critical','degraded')
         AND created_at > now() - interval '1 hour'`
      );
      const failCount = result.rows[0]?.fail_count ?? 0;

      if (failCount > 10) {
        await writeHealthSnapshot('warn', 'media', `High media failure rate: ${failCount} failures in last hour`, { failCount });
      }

      return { rowsAffected: failCount, meta: { media_failures_1h: failCount } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
