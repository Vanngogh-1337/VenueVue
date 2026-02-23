import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'media_anomaly_logger',
  description: 'Log media anomalies: expired URLs, missing profile pics, orphaned assets',
  cronExpression: '30 * * * *',
  timeoutMs: 30000,
  priority: 'P2',
  subsystem: 'media',
  handler: async () => {
    const metrics: Record<string, number> = {};

    try {
      const { rows: [{ cnt: expiredStories }] } = await pool.query(
        `SELECT count(*)::int AS cnt FROM stories
         WHERE image_url LIKE '%supabase%'
           AND created_at < NOW() - INTERVAL '7 days'
           AND expires_at < NOW()`
      );
      metrics.expired_supabase_stories = expiredStories;
      if (expiredStories > 0) {
        console.warn(`[media_anomaly_logger] ${expiredStories} stories with Supabase URLs past expiry`);
      }
    } catch (_: any) {
      metrics.expired_supabase_stories = -1;
    }

    try {
      const { rows: [{ cnt: missingProfilePics }] } = await pool.query(
        `SELECT count(DISTINCT u.id)::int AS cnt FROM users u
         INNER JOIN user_media um ON um.user_id = u.id AND um.deleted_at IS NULL
         WHERE u.profile_picture_url IS NULL`
      );
      metrics.users_with_media_but_no_profile_pic = missingProfilePics;
      if (missingProfilePics > 0) {
        console.warn(`[media_anomaly_logger] ${missingProfilePics} users have uploaded media but null profile_picture_url`);
      }
    } catch (_: any) {
      metrics.users_with_media_but_no_profile_pic = -1;
    }

    try {
      const { rows: [{ cnt: videosNoPoster }] } = await pool.query(
        `SELECT count(*)::int AS cnt FROM stories
         WHERE media_type = 'video' AND poster_url IS NULL`
      );
      metrics.videos_missing_poster = videosNoPoster;
      if (videosNoPoster > 0) {
        console.warn(`[media_anomaly_logger] ${videosNoPoster} video stories missing poster_url`);
      }
    } catch (_: any) {
      metrics.videos_missing_poster = -1;
    }

    try {
      const { rows: [{ cnt: orphanedMedia }] } = await pool.query(
        `SELECT count(*)::int AS cnt FROM user_media um
         LEFT JOIN users u ON u.id = um.user_id
         WHERE u.id IS NULL AND um.deleted_at IS NULL`
      );
      metrics.orphaned_media_assets = orphanedMedia;
      if (orphanedMedia > 0) {
        console.warn(`[media_anomaly_logger] ${orphanedMedia} media assets with no corresponding user record`);
      }
    } catch (_: any) {
      metrics.orphaned_media_assets = -1;
    }

    const totalAnomalies = Object.values(metrics).reduce((sum, v) => sum + Math.max(0, v), 0);
    console.log(`[media_anomaly_logger] Scan complete. Total anomalies: ${totalAnomalies}`, metrics);

    return {
      rowsAffected: totalAnomalies,
      meta: metrics,
    };
  },
});
