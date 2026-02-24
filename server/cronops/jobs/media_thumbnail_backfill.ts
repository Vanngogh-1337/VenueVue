import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'media_thumbnail_backfill',
  description: 'Find stories or user_media where video thumbnail (poster_url) is missing',
  cronExpression: '*/10 * * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'media',
  handler: async () => {
    let missingCount = 0;
    try {
      const storiesResult = await pool.query(
        `SELECT count(*)::int AS cnt FROM stories
         WHERE media_type = 'video' AND poster_url IS NULL LIMIT 20`
      );
      missingCount += storiesResult.rows[0]?.cnt ?? 0;
    } catch (err: any) {
      console.error('[CronOps:media_thumbnail_backfill] Stories query failed:', err.message);
    }

    try {
      const mediaResult = await pool.query(
        `SELECT count(*)::int AS cnt FROM user_media
         WHERE media_type = 'video' AND poster_url IS NULL LIMIT 20`
      );
      missingCount += mediaResult.rows[0]?.cnt ?? 0;
    } catch (err: any) {
      console.error('[CronOps:media_thumbnail_backfill] User media query failed:', err.message);
    }

    return { rowsAffected: missingCount, meta: { missing_thumbnails: missingCount } };
  },
});
