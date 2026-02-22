import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'purchase_reconciliation',
  description: 'Mark stuck pending purchases older than 30 minutes as failed, detect orphaned Stripe sessions',
  cronExpression: '*/15 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'economy',
  handler: async () => {
    let count = 0;

    try {
      const result = await pool.query(`
        UPDATE purchases
        SET status = 'expired'
        WHERE status = 'pending'
          AND created_at < NOW() - INTERVAL '30 minutes'
      `);
      count = result.rowCount ?? 0;
      if (count > 0) console.log(`[PurchaseReconciliation] Expired ${count} stuck pending purchases`);
    } catch (err: any) {
      console.error('[PurchaseReconciliation] Error expiring purchases:', err.message);
    }

    return { rowsAffected: count, meta: { expired_purchases: count } };
  },
});
