import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'moderation_quarantine',
  description: 'Audit that blocked/review content is not publicly visible and fix visibility if needed',
  cronExpression: '*/1 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'moderation',
  handler: async () => {
    let repaired = 0;
    try {
      const storiesResult = await pool.query(
        `UPDATE stories SET visibility = 'hidden'
         WHERE moderation_state IN ('blocked','review') AND visibility IN ('public','active')
         RETURNING id`
      );
      repaired += storiesResult.rowCount ?? 0;
    } catch (err: any) {
      console.error('[CronOps:moderation_quarantine] Stories update failed:', err.message);
    }

    try {
      const mediaResult = await pool.query(
        `UPDATE user_media SET visibility = 'hidden'
         WHERE moderation_state IN ('blocked','review') AND visibility IN ('public','active')
         RETURNING id`
      );
      repaired += mediaResult.rowCount ?? 0;
    } catch (err: any) {
      console.error('[CronOps:moderation_quarantine] User media update failed:', err.message);
    }

    return { rowsAffected: repaired, meta: { repaired_visibility: repaired } };
  },
});
