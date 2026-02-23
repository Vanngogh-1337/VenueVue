import { registerJob } from '../registry';
import { pool } from '../../db';

const LOCK_KEY = 200001;
const TAG = '[StoreSelfHeal]';

registerJob({
  jobKey: 'store_selfheal',
  description: 'Self-healing reconciliation for store SKUs, products, purchases, inventory, and wallets',
  cronExpression: '*/30 * * * *',
  timeoutMs: 120000,
  priority: 'P0',
  subsystem: 'store',
  handler: async () => {
    const client = await pool.connect();
    let totalRepairs = 0;
    const meta: Record<string, unknown> = {};

    try {
      const lockResult = await client.query('SELECT pg_try_advisory_lock($1) AS acquired', [LOCK_KEY]);
      if (!lockResult.rows[0]?.acquired) {
        return { rowsAffected: 0, warning: 'Could not acquire advisory lock — another instance is running', meta: { skipped: true } };
      }

      try {
        // --- (a) SKU orphan detection ---
        let skuOrphansFound = 0;
        let skuOrphansRepaired = 0;
        try {
          const orphanSkus = await client.query(`
            SELECT s.id AS sku_id, s.code
            FROM store_skus s
            LEFT JOIN store_sku_product_map m ON m.sku_id = s.id
            WHERE m.id IS NULL
          `);
          skuOrphansFound = orphanSkus.rowCount ?? 0;

          if (skuOrphansFound > 0) {
            console.log(`${TAG} Found ${skuOrphansFound} orphan SKUs without product mapping`);
            for (const row of orphanSkus.rows) {
              const matchResult = await client.query(
                `SELECT id FROM store_products WHERE slug = $1 LIMIT 1`,
                [row.code]
              );
              if (matchResult.rows.length > 0) {
                await client.query(
                  `INSERT INTO store_sku_product_map (sku_id, product_id, is_canonical)
                   VALUES ($1, $2, true)
                   ON CONFLICT DO NOTHING`,
                  [row.sku_id, matchResult.rows[0].id]
                );
                skuOrphansRepaired++;
                console.log(`${TAG} Auto-mapped SKU ${row.code} (id=${row.sku_id}) -> product id=${matchResult.rows[0].id}`);
              } else {
                console.warn(`${TAG} Orphan SKU ${row.code} (id=${row.sku_id}) has no matching product`);
              }
            }
          }
        } catch (err: any) {
          console.error(`${TAG} SKU orphan check error:`, err.message);
        }
        totalRepairs += skuOrphansRepaired;
        meta.sku_orphans_found = skuOrphansFound;
        meta.sku_orphans_repaired = skuOrphansRepaired;

        // --- (b) Product orphan detection ---
        let productOrphans = 0;
        try {
          const orphanProducts = await client.query(`
            SELECT p.id, p.slug, p.name
            FROM store_products p
            LEFT JOIN store_sku_product_map m ON m.product_id = p.id
            WHERE m.id IS NULL
          `);
          productOrphans = orphanProducts.rowCount ?? 0;
          if (productOrphans > 0) {
            for (const row of orphanProducts.rows) {
              console.warn(`${TAG} Product orphan: "${row.name}" (slug=${row.slug}, id=${row.id}) has no SKU mapping`);
            }
          }
        } catch (err: any) {
          console.error(`${TAG} Product orphan check error:`, err.message);
        }
        meta.product_orphans = productOrphans;

        // --- (c) Unfulfilled purchase recovery ---
        let purchasesRecovered = 0;
        let purchasesChecked = 0;
        try {
          const stuckPurchases = await client.query(`
            SELECT id, user_id, product_slug, stripe_session_id
            FROM purchases
            WHERE status = 'pending'
              AND stripe_session_id IS NOT NULL
              AND created_at < NOW() - INTERVAL '30 minutes'
              AND created_at > NOW() - INTERVAL '24 hours'
          `);
          purchasesChecked = stuckPurchases.rowCount ?? 0;

          if (purchasesChecked > 0) {
            console.log(`${TAG} Found ${purchasesChecked} stuck pending purchases to check`);
            let stripe: any = null;
            try {
              const { getUncachableStripeClient } = await import('../../stripeClient');
              stripe = await getUncachableStripeClient();
            } catch (err: any) {
              console.error(`${TAG} Could not initialize Stripe client:`, err.message);
            }

            if (stripe) {
              for (const purchase of stuckPurchases.rows) {
                try {
                  const session = await stripe.checkout.sessions.retrieve(purchase.stripe_session_id);
                  if (session.payment_status === 'paid') {
                    await client.query(
                      `UPDATE purchases SET status = 'completed', fulfilled_at = NOW() WHERE id = $1`,
                      [purchase.id]
                    );
                    purchasesRecovered++;
                    console.log(`${TAG} Recovered purchase id=${purchase.id} (session=${purchase.stripe_session_id}) — marked completed`);
                  }
                } catch (err: any) {
                  console.error(`${TAG} Error checking Stripe session for purchase id=${purchase.id}:`, err.message);
                }
              }
            }
          }
        } catch (err: any) {
          console.error(`${TAG} Purchase recovery error:`, err.message);
        }
        totalRepairs += purchasesRecovered;
        meta.purchases_checked = purchasesChecked;
        meta.purchases_recovered = purchasesRecovered;

        // --- (d) Inventory negative balance check ---
        let negativeInventory = 0;
        try {
          const negRows = await client.query(`
            SELECT id, user_id, sku_id, qty
            FROM user_inventory
            WHERE qty < 0
          `);
          negativeInventory = negRows.rowCount ?? 0;
          if (negativeInventory > 0) {
            for (const row of negRows.rows) {
              console.warn(`${TAG} VIOLATION: Negative inventory — user_id=${row.user_id} sku_id=${row.sku_id} qty=${row.qty}`);
            }
          }
        } catch (err: any) {
          console.error(`${TAG} Inventory check error:`, err.message);
        }
        meta.negative_inventory_violations = negativeInventory;

        // --- (e) Wallet balance sanity ---
        let walletDiscrepancies = 0;
        try {
          const discrepancies = await client.query(`
            WITH recent_wallets AS (
              SELECT DISTINCT user_id FROM wallet_ledger
              WHERE created_at > NOW() - INTERVAL '1 hour'
            ),
            ledger_sums AS (
              SELECT wl.user_id, COALESCE(SUM(wl.amount), 0)::int AS computed_balance
              FROM wallet_ledger wl
              INNER JOIN recent_wallets rw ON rw.user_id = wl.user_id
              GROUP BY wl.user_id
            )
            SELECT w.user_id, w.balance AS wallet_balance, ls.computed_balance
            FROM wallets w
            INNER JOIN ledger_sums ls ON ls.user_id = w.user_id
            WHERE w.balance != ls.computed_balance
          `);
          walletDiscrepancies = discrepancies.rowCount ?? 0;
          if (walletDiscrepancies > 0) {
            for (const row of discrepancies.rows) {
              console.warn(`${TAG} Wallet discrepancy: user_id=${row.user_id} wallet_balance=${row.wallet_balance} computed=${row.computed_balance}`);
            }
          }
        } catch (err: any) {
          console.error(`${TAG} Wallet sanity check error:`, err.message);
        }
        meta.wallet_discrepancies = walletDiscrepancies;

      } finally {
        await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
      }
    } finally {
      client.release();
    }

    if (totalRepairs > 0) {
      console.log(`${TAG} Completed with ${totalRepairs} total repairs`);
    }

    return { rowsAffected: totalRepairs, meta };
  },
});
