import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'compute_recommendations',
  description: 'Pre-compute collaborative filtering people recommendations based on social graph overlap',
  cronExpression: '0 */4 * * *',
  timeoutMs: 5 * 60 * 1000,
  priority: 'P2',
  subsystem: 'recommendations',
  handler: async () => {
    let totalRows = 0;

    try {
      const activeUsers = await pool.query(
        `SELECT id FROM users
         WHERE is_banned = false AND user_type = 'user'
         AND last_seen_at > now() - interval '30 days'
         ORDER BY last_seen_at DESC
         LIMIT 500`
      );

      const userIds = activeUsers.rows.map((r: any) => r.id);
      if (userIds.length === 0) {
        return { rowsAffected: 0, meta: { reason: 'no_active_users' } };
      }

      for (const userId of userIds) {
        const result = await pool.query(
          `WITH my_follows AS (
            SELECT following_id FROM follows WHERE follower_id = $1 AND status = 'approved'
          ),
          my_followers AS (
            SELECT follower_id FROM follows WHERE following_id = $1 AND status = 'approved'
          ),
          blocked AS (
            SELECT blocked_user_id AS uid FROM blocked_users WHERE blocker_id = $1
            UNION
            SELECT blocker_id AS uid FROM blocked_users WHERE blocked_user_id = $1
          ),
          already_connected AS (
            SELECT following_id AS uid FROM my_follows
            UNION
            SELECT $1::int AS uid
            UNION
            SELECT uid FROM blocked
          ),
          -- Users who follow the same people I follow (shared followings)
          shared_followings AS (
            SELECT f2.follower_id AS candidate, COUNT(*) AS overlap
            FROM follows f1
            JOIN follows f2 ON f1.following_id = f2.following_id AND f2.follower_id != $1
            WHERE f1.follower_id = $1 AND f1.status = 'approved' AND f2.status = 'approved'
            AND f2.follower_id NOT IN (SELECT uid FROM already_connected)
            GROUP BY f2.follower_id
          ),
          -- Users who share followers with me (followed by same people)
          shared_followers AS (
            SELECT f2.following_id AS candidate, COUNT(*) AS overlap
            FROM follows f1
            JOIN follows f2 ON f1.follower_id = f2.follower_id AND f2.following_id != $1
            WHERE f1.following_id = $1 AND f1.status = 'approved' AND f2.status = 'approved'
            AND f2.following_id NOT IN (SELECT uid FROM already_connected)
            GROUP BY f2.following_id
          ),
          -- Users checked in at same venues recently
          venue_copresence AS (
            SELECT c2.session_id::int AS candidate, COUNT(DISTINCT c1.venue_id) AS overlap
            FROM check_ins c1
            JOIN check_ins c2 ON c1.venue_id = c2.venue_id
              AND c2.session_id != c1.session_id
              AND c2.created_at > now() - interval '14 days'
            WHERE c1.session_id = $1::text
              AND c1.created_at > now() - interval '14 days'
            GROUP BY c2.session_id
            HAVING c2.session_id ~ '^[0-9]+$'
          ),
          combined AS (
            SELECT candidate,
              COALESCE(sf.overlap, 0) * 3 + COALESCE(sr.overlap, 0) * 2 + COALESCE(vc.overlap, 0) * 1 AS raw_score
            FROM shared_followings sf
            FULL OUTER JOIN shared_followers sr USING (candidate)
            FULL OUTER JOIN venue_copresence vc USING (candidate)
            WHERE candidate IS NOT NULL
              AND candidate NOT IN (SELECT uid FROM already_connected)
          )
          SELECT candidate, raw_score,
            CASE
              WHEN sf_overlap > 0 AND sr_overlap > 0 THEN 'mutual_network'
              WHEN sf_overlap > 0 THEN 'shared_interests'
              WHEN sr_overlap > 0 THEN 'shared_audience'
              WHEN vc_overlap > 0 THEN 'venue_copresence'
              ELSE 'social_graph'
            END AS reason
          FROM (
            SELECT c.candidate, c.raw_score,
              COALESCE(sf.overlap, 0) AS sf_overlap,
              COALESCE(sr.overlap, 0) AS sr_overlap,
              COALESCE(vc.overlap, 0) AS vc_overlap
            FROM combined c
            LEFT JOIN shared_followings sf ON sf.candidate = c.candidate
            LEFT JOIN shared_followers sr ON sr.candidate = c.candidate
            LEFT JOIN venue_copresence vc ON vc.candidate = c.candidate
          ) sub
          JOIN users u ON u.id = sub.candidate AND u.is_banned = false AND u.user_type = 'user'
          ORDER BY raw_score DESC
          LIMIT 50`,
          [userId]
        );

        if (result.rows.length > 0) {
          await pool.query(
            `DELETE FROM user_recommendations WHERE user_id = $1`,
            [userId]
          );

          const values: string[] = [];
          const params: any[] = [userId];
          let paramIdx = 2;

          for (const row of result.rows) {
            values.push(`($1, $${paramIdx}, $${paramIdx + 1}, $${paramIdx + 2}, now())`);
            params.push(row.candidate, parseFloat(row.raw_score) || 0, row.reason || 'social_graph');
            paramIdx += 3;
          }

          if (values.length > 0) {
            await pool.query(
              `INSERT INTO user_recommendations (user_id, recommended_user_id, score, reason, computed_at)
               VALUES ${values.join(', ')}
               ON CONFLICT (user_id, recommended_user_id) DO UPDATE SET
                 score = EXCLUDED.score,
                 reason = EXCLUDED.reason,
                 computed_at = EXCLUDED.computed_at`,
              params
            );
            totalRows += values.length;
          }
        }
      }

      return {
        rowsAffected: totalRows,
        meta: {
          users_processed: userIds.length,
          recommendations_generated: totalRows,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'required tables do not exist yet' } };
      }
      throw err;
    }
  },
});
