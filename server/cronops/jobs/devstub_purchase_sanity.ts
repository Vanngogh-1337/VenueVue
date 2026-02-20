import { registerJob } from '../registry';
import { pool } from '../../db';
import { writeHealthSnapshot } from '../report';

registerJob({
  jobKey: 'devstub_purchase_sanity',
  description: 'Check for unusual purchase patterns in dev environment',
  cronExpression: '0 * * * *',
  timeoutMs: 15000,
  priority: 'P0',
  subsystem: 'store',
  devOnly: true,
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT count(*)::int AS cnt FROM wallet_ledger
         WHERE created_at > now() - interval '1 hour'`
      );
      const purchaseCount = result.rows[0]?.cnt ?? 0;

      if (purchaseCount > 100) {
        await writeHealthSnapshot('warn', 'store', `Unusual purchase volume in dev: ${purchaseCount} in last hour`, {
          purchase_count: purchaseCount,
        });
      }

      return { rowsAffected: purchaseCount, meta: { purchases_last_hour: purchaseCount } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
