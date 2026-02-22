import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'media_asset_cleanup',
  description: 'Mark stuck media_assets (uploading/processing >1h) as failed and clean refs',
  cronExpression: '*/10 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'media',
  handler: async () => {
    try {
      const result = await pool.query(`
        UPDATE media_assets
        SET status = 'failed', updated_at = now()
        WHERE status IN ('uploading', 'processing')
          AND created_at < now() - interval '1 hour'
      `);
      const fixed = result.rowCount ?? 0;
      if (fixed > 0) console.log(`[MediaAssetCleanup] Marked ${fixed} stuck media_assets as failed`);
      return { rowsAffected: fixed, meta: { stuck_assets_cleaned: fixed } };
    } catch (err: any) {
      console.error('[MediaAssetCleanup] Error:', err.message);
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
