import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'entitlements_reconcile',
  description: 'Check wallet balances for negative values and record anomalies',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'store',
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT * FROM wallets WHERE balance < 0 LIMIT 10`
      );
      const negativeWallets = result.rows;

      for (const wallet of negativeWallets) {
        await recordAnomaly('warn', 'negative_wallet_balance', 'wallets', wallet.id ?? null, {
          user_id: wallet.user_id,
          balance: wallet.balance,
        });
      }

      return { rowsAffected: negativeWallets.length, meta: { repaired_entitlements: negativeWallets.length } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
