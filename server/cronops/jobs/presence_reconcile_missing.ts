import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'presence_reconcile_missing',
  description: 'Backfill place_id/venue_id for active presence rows missing location data',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'presence',
  handler: async () => {
    try {
      const orphanRows = await pool.query(
        `SELECT id, user_id FROM presence
         WHERE place_id IS NULL AND venue_id IS NULL AND is_active = true
         LIMIT 100`
      );

      if (orphanRows.rowCount === 0 || orphanRows.rows.length === 0) {
        return { rowsAffected: 0, meta: { orphans_found: 0 } };
      }

      let backfilledCount = 0;

      for (const row of orphanRows.rows) {
        const checkin = await pool.query(
          `SELECT venue_id FROM check_ins
           WHERE session_id = $1::text AND created_at > now() - interval '30 minutes'
           ORDER BY created_at DESC LIMIT 1`,
          [String(row.user_id)]
        );

        if (checkin.rows.length > 0 && checkin.rows[0].venue_id) {
          await pool.query(
            `UPDATE presence SET venue_id = $1 WHERE id = $2`,
            [checkin.rows[0].venue_id, row.id]
          );
          backfilledCount++;
        }
      }

      return {
        rowsAffected: backfilledCount,
        meta: {
          orphans_found: orphanRows.rowCount,
          backfilled: backfilledCount,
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
