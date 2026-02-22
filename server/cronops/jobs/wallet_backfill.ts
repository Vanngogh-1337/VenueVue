import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'wallet_backfill',
  description: 'Create wallets with 100 welcome coins for users missing one',
  cronExpression: '*/10 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'economy',
  handler: async () => {
    let count = 0;

    try {
      const result = await pool.query(`
        INSERT INTO wallets (user_id, balance, lifetime_earned, created_at, updated_at)
        SELECT u.id, 100, 100, NOW(), NOW()
        FROM users u
        WHERE NOT EXISTS (SELECT 1 FROM wallets w WHERE w.user_id = u.id)
        ON CONFLICT DO NOTHING
      `);
      count = result.rowCount ?? 0;
      if (count > 0) console.log(`[WalletBackfill] Created ${count} wallets with 100 welcome coins`);
    } catch (err: any) {
      console.error('[WalletBackfill] Error creating wallets:', err.message);
    }

    return { rowsAffected: count };
  },
});
