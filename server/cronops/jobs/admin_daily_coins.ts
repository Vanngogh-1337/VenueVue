import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'admin_daily_coins',
  description: 'Top up all admin users to 10,000 coins daily for testing',
  cronExpression: '0 0 * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'admin',
  handler: async () => {
    try {
      // Step 1: Get all admin users
      const adminResult = await pool.query(
        `SELECT id FROM users WHERE is_admin = true`
      );

      if (!adminResult.rows || adminResult.rows.length === 0) {
        return {
          rowsAffected: 0,
          meta: { admins_found: 0, wallets_topped_up: 0, ledger_entries_created: 0 },
        };
      }

      const adminIds = adminResult.rows.map((row: any) => row.id);
      let walletsToppedup = 0;
      let ledgerEntriesCreated = 0;

      // Step 2 & 3: For each admin, check balance, top up if needed, and create ledger entry
      for (const adminId of adminIds) {
        try {
          // Step 2: Get current balance
          const getBalanceResult = await pool.query(
            `SELECT balance FROM wallets WHERE user_id = $1`,
            [adminId]
          );

          let oldBalance = 0;
          if (getBalanceResult.rows && getBalanceResult.rows.length > 0) {
            oldBalance = getBalanceResult.rows[0].balance;
          }

          // Step 3: Only top up if balance < 10000
          if (oldBalance < 10000) {
            // Update wallet to 10000
            const updateResult = await pool.query(
              `UPDATE wallets SET balance = 10000 WHERE user_id = $1 AND balance < 10000 RETURNING balance`,
              [adminId]
            );

            // If update returned a row, the wallet was changed
            if ((updateResult.rowCount ?? 0) > 0) {
              // Calculate delta and create ledger entry
              const delta = 10000 - oldBalance;
              const ledgerResult = await pool.query(
                `INSERT INTO wallet_ledger (user_id, type, amount, reason, balance_after, provider)
                 VALUES ($1, 'credit', $2, 'admin_daily_topup', 10000, 'dev_stub')`,
                [adminId, delta]
              );

              if ((ledgerResult.rowCount ?? 0) > 0) {
                ledgerEntriesCreated++;
                walletsToppedup++;
              }
            }
          } else if (oldBalance === 0) {
            // Wallet doesn't exist, create it
            const createResult = await pool.query(
              `INSERT INTO wallets (user_id, balance) VALUES ($1, 10000) ON CONFLICT (user_id) DO NOTHING RETURNING balance`,
              [adminId]
            );

            if ((createResult.rowCount ?? 0) > 0) {
              // New wallet created with 10000
              const ledgerResult = await pool.query(
                `INSERT INTO wallet_ledger (user_id, type, amount, reason, balance_after, provider)
                 VALUES ($1, 'credit', 10000, 'admin_daily_topup', 10000, 'dev_stub')`,
                [adminId]
              );

              if ((ledgerResult.rowCount ?? 0) > 0) {
                ledgerEntriesCreated++;
                walletsToppedup++;
              }
            }
          }
          // else: balance >= 10000, skip this admin
        } catch (adminErr: any) {
          // Log individual admin errors but continue with others
          console.warn(`[CronOps] admin_daily_coins: Failed to process admin ${adminId}:`, adminErr?.message);
        }
      }

      return {
        rowsAffected: walletsToppedup,
        meta: {
          admins_found: adminIds.length,
          wallets_topped_up: walletsToppedup,
          ledger_entries_created: ledgerEntriesCreated,
        },
      };
    } catch (err: any) {
      // Graceful handling for missing tables
      if (err?.message?.includes('does not exist')) {
        return {
          rowsAffected: 0,
          meta: {
            stub: true,
            reason: 'users, wallets, or wallet_ledger table does not exist',
          },
        };
      }
      throw err;
    }
  },
});
