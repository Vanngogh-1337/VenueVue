import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'story_owner_delete_check',
  description: 'Check if expired stories older than 48h still exist and should be hard-deleted',
  cronExpression: '0 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'media',
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT count(*)::int AS stale_count FROM stories
         WHERE visibility = 'expired' AND created_at < now() - interval '48 hours'`
      );
      const staleCount = result.rows[0]?.stale_count ?? 0;

      if (staleCount > 0) {
        await recordAnomaly('warn', 'stale_expired_stories', 'stories', null, {
          stale_count: staleCount,
          message: `${staleCount} expired stories older than 48h should be hard-deleted`,
        });
      }

      return { rowsAffected: staleCount, meta: { stale_expired_stories: staleCount } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
