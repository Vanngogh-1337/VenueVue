import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'venue_events_archive',
  description: 'Mark past venue events as archived after 7 days',
  cronExpression: '0 2 * * *',
  timeoutMs: 60000,
  priority: 'P2',
  subsystem: 'venue_ops',
  handler: async () => {
    let totalAffected = 0;
    try {
      const archived = await pool.query(
        `UPDATE venue_events SET status = 'archived'
         WHERE status = 'published'
           AND start_time < now() - interval '7 days'`
      );
      totalAffected += archived.rowCount ?? 0;

      return {
        rowsAffected: totalAffected,
        meta: { events_archived: archived.rowCount ?? 0 },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
