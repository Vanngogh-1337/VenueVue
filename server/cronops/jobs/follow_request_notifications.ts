import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'follow_request_notifications',
  description: 'Create missing notifications for pending follow requests',
  cronExpression: '*/5 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'social',
  handler: async () => {
    try {
      const missing = await pool.query(
        `SELECT f.id, f.follower_id, f.following_id
         FROM follows f
         LEFT JOIN notifications n
           ON n.type = 'follow_request'
           AND n.payload LIKE '%"follower_id":' || f.follower_id || '%'
           AND n.user_id = f.following_id
         WHERE f.status = 'requested' AND n.id IS NULL
         LIMIT 50`
      );

      let created = 0;
      for (const row of missing.rows ?? []) {
        await pool.query(
          `INSERT INTO notifications (user_id, type, title, message, payload)
           VALUES ($1, 'follow_request', 'New follow request', 'You have a new follow request', $2)`,
          [row.following_id, JSON.stringify({ follower_id: row.follower_id, follow_id: row.id })]
        );
        created++;
      }

      return {
        rowsAffected: created,
        meta: { notifications_created: created },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'follows or notifications table does not exist' } };
      }
      throw err;
    }
  },
});
