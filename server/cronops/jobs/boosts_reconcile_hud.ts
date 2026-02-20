import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'boosts_reconcile_hud',
  description: 'Reconcile HUD boost flags with actual active boost rows',
  cronExpression: '*/2 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'boosts',
  handler: async () => {
    try {
      const driftResult = await pool.query(
        `SELECT ci.id as checkin_id, ci.venue_id
         FROM check_ins ci
         WHERE ci.boosted = true
         AND ci.status = 'active'
         AND NOT EXISTS (
           SELECT 1 FROM venue_boosts vb
           WHERE vb.venue_id = ci.venue_id
           AND vb.status = 'ACTIVE'
         )
         LIMIT 100`
      );

      let fixed = 0;
      for (const row of driftResult.rows ?? []) {
        await pool.query(
          `UPDATE check_ins SET boosted = false WHERE id = $1`,
          [row.checkin_id]
        );
        fixed++;
      }

      return {
        rowsAffected: fixed,
        meta: { drift_fixed: fixed },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist') || err?.message?.includes('column')) {
        return { rowsAffected: 0, meta: { stub: true, reason: 'Required tables or columns do not exist' } };
      }
      throw err;
    }
  },
});
