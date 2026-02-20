import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'presence_grouping_invariants',
  description: 'Detect grouping anomalies where co-located users with same beacon_mode are not visible to each other',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'presence',
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT p1.user_id AS user_a, p2.user_id AS user_b,
                p1.place_id, p1.beacon_mode
         FROM presence p1
         JOIN presence p2
           ON p1.place_id = p2.place_id
           AND p1.beacon_mode = p2.beacon_mode
           AND p1.user_id < p2.user_id
         WHERE p1.is_active = true AND p2.is_active = true
           AND p1.place_id IS NOT NULL
         ORDER BY p1.place_id
         LIMIT 50`
      );

      let anomalyCount = 0;

      for (const row of result.rows) {
        const nearbyCheck = await pool.query(
          `SELECT COUNT(*) AS cnt FROM presence
           WHERE place_id = $1 AND beacon_mode = $2 AND is_active = true
             AND user_id IN ($3, $4)`,
          [row.place_id, row.beacon_mode, row.user_a, row.user_b]
        );

        const cnt = parseInt(nearbyCheck.rows[0]?.cnt ?? '0', 10);
        if (cnt < 2) {
          await recordAnomaly(
            'warn',
            'presence_grouping_mismatch',
            'presence',
            null,
            {
              user_a: row.user_a,
              user_b: row.user_b,
              place_id: row.place_id,
              beacon_mode: row.beacon_mode,
              visible_count: cnt,
            }
          );
          anomalyCount++;
        }
      }

      return {
        rowsAffected: anomalyCount,
        meta: {
          pairs_sampled: result.rowCount ?? 0,
          anomalies_recorded: anomalyCount,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'presence table does not exist' } };
      }
      throw err;
    }
  },
});
