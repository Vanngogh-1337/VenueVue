import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'events_outbox_prune',
  description: 'Prune processed events from the outbox older than 7 days',
  cronExpression: '0 3 * * *',
  timeoutMs: 30000,
  priority: 'P2',
  subsystem: 'integrity',
  handler: async () => {
    try {
      const result = await pool.query(
        `DELETE FROM vv_events_outbox
         WHERE created_at < now() - interval '7 days'
           AND processed_at IS NOT NULL
         RETURNING id`
      );
      return {
        rowsAffected: result.rowCount ?? 0,
        meta: { outbox_entries_pruned: result.rowCount ?? 0 },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
