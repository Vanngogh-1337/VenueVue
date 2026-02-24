import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'matches_reconcile_mutual',
  description: 'Create matches for mutual likes that are missing a match row',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'matching',
  handler: async () => {
    try {
      const mutual = await pool.query(
        `SELECT l1.from_user_id as user1, l1.to_user_id as user2
         FROM beacon_likes l1
         INNER JOIN beacon_likes l2
           ON l1.from_user_id = l2.to_user_id AND l1.to_user_id = l2.from_user_id
         LEFT JOIN matches m
           ON m.user_id_1 = LEAST(l1.from_user_id, l1.to_user_id)
           AND m.user_id_2 = GREATEST(l1.from_user_id, l1.to_user_id)
         WHERE m.id IS NULL
         LIMIT 50`
      );

      let created = 0;
      for (const row of mutual.rows ?? []) {
        const u1 = Math.min(row.user1, row.user2);
        const u2 = Math.max(row.user1, row.user2);
        await pool.query(
          `INSERT INTO matches (user_id_1, user_id_2, status, mode)
           VALUES ($1, $2, 'matched', 'dating')
           ON CONFLICT DO NOTHING`,
          [u1, u2]
        );
        created++;
      }

      return {
        rowsAffected: created,
        meta: { matches_created: created },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'beacon_likes or matches table does not exist' } };
      }
      throw err;
    }
  },
});
