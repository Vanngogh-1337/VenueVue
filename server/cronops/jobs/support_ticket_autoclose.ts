import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'support_ticket_autoclose',
  description: 'Auto-close resolved support tickets with no activity for 7 days',
  cronExpression: '0 6 * * *',
  timeoutMs: 30000,
  priority: 'P2',
  subsystem: 'support',
  handler: async () => {
    try {
      const result = await pool.query(
        `UPDATE support_tickets SET status = 'closed', updated_at = now()
         WHERE status = 'resolved'
           AND updated_at < now() - interval '7 days'`
      );
      return {
        rowsAffected: result.rowCount ?? 0,
        meta: { auto_closed: result.rowCount ?? 0 },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
