import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'media_thumbnail_selfheal',
  description: 'Generate missing thumbnails/posters for video stories',
  cronExpression: '0 * * * *',
  timeoutMs: 60000,
  priority: 'P1',
  subsystem: 'media',
  handler: async () => {
    let fixed = 0;
    let checked = 0;
    const errors: string[] = [];

    try {
      const { rows: missingPosters } = await pool.query(
        `SELECT id, image_url FROM stories
         WHERE media_type = 'video' AND poster_url IS NULL AND image_url IS NOT NULL
         LIMIT 20`
      );

      checked = missingPosters.length;

      for (const story of missingPosters) {
        try {
          await pool.query(
            `UPDATE stories SET poster_url = $1 WHERE id = $2`,
            [story.image_url, story.id]
          );
          fixed++;
        } catch (err: any) {
          const msg = `story ${story.id}: ${err?.message ?? 'unknown'}`;
          errors.push(msg);
          console.error(`[media_thumbnail_selfheal] Failed for ${msg}`);
        }
      }

      if (fixed > 0) {
        console.log(`[media_thumbnail_selfheal] Fixed ${fixed}/${checked} video stories with missing poster_url`);
      }
    } catch (err: any) {
      console.error('[media_thumbnail_selfheal] Query failed:', err?.message);
      return { rowsAffected: 0, meta: { error: err?.message } };
    }

    return {
      rowsAffected: fixed,
      meta: { checked, fixed, errors: errors.length > 0 ? errors : undefined },
    };
  },
});
