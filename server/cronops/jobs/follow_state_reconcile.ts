import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'follow_state_reconcile',
  description: 'Detect follows table inconsistencies: stale requests, duplicate edges',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'social',
  handler: async () => {
    let totalAnomalies = 0;

    try {
      const staleRequests = await pool.query(
        `SELECT id, follower_id, following_id FROM follows
         WHERE status = 'requested' AND created_at < now() - interval '30 days'
         LIMIT 100`
      );
      const staleCount = staleRequests.rows?.length ?? 0;

      for (const row of staleRequests.rows ?? []) {
        await recordAnomaly('warn', 'stale_follow_request', 'follows', row.id, {
          follower_id: row.follower_id,
          following_id: row.following_id,
        });
        totalAnomalies++;
      }

      const dupeResult = await pool.query(
        `SELECT follower_id, following_id, COUNT(*) as cnt
         FROM follows
         GROUP BY follower_id, following_id
         HAVING COUNT(*) > 1
         LIMIT 100`
      );
      const dupeCount = dupeResult.rows?.length ?? 0;

      for (const row of dupeResult.rows ?? []) {
        await recordAnomaly('warn', 'duplicate_follow_edge', 'follows', null, {
          follower_id: row.follower_id,
          following_id: row.following_id,
          count: row.cnt,
        });
        totalAnomalies++;
      }

      return {
        rowsAffected: totalAnomalies,
        meta: {
          stale_requests: staleCount,
          duplicate_edges: dupeCount,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'follows table or columns do not exist' } };
      }
      throw err;
    }
  },
});
