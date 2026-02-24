import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'invariants_master_sweep',
  description: 'Run multiple integrity checks: expired stories, blocked media visibility, negative wallets',
  cronExpression: '*/15 * * * *',
  timeoutMs: 120000,
  priority: 'P0',
  subsystem: 'integrity',
  handler: async () => {
    let anomaliesFound = 0;
    let anomaliesFixed = 0;

    try {
      const expiredStories = await pool.query(
        `SELECT count(*)::int AS cnt FROM stories
         WHERE created_at < now() - interval '24 hours' AND visibility != 'expired'`
      );
      const staleStoryCount = expiredStories.rows[0]?.cnt ?? 0;
      if (staleStoryCount > 0) {
        anomaliesFound += staleStoryCount;
        await recordAnomaly('warn', 'stories_not_expired', 'stories', null, {
          count: staleStoryCount,
        });
      }
    } catch (err: any) {
      console.error('[CronOps:invariants] Stories expiry check failed:', err.message);
    }

    try {
      const blockedMedia = await pool.query(
        `SELECT count(*)::int AS cnt FROM user_media
         WHERE moderation_state = 'blocked' AND visibility IN ('public','active')`
      );
      const blockedVisibleCount = blockedMedia.rows[0]?.cnt ?? 0;
      if (blockedVisibleCount > 0) {
        anomaliesFound += blockedVisibleCount;
        await recordAnomaly('critical', 'blocked_media_visible', 'user_media', null, {
          count: blockedVisibleCount,
        });
      }
    } catch (err: any) {
      console.error('[CronOps:invariants] Blocked media check failed:', err.message);
    }

    try {
      const negativeWallets = await pool.query(
        `SELECT count(*)::int AS cnt FROM wallets WHERE balance < 0`
      );
      const negativeCount = negativeWallets.rows[0]?.cnt ?? 0;
      if (negativeCount > 0) {
        anomaliesFound += negativeCount;
        await recordAnomaly('warn', 'negative_wallet_balance', 'wallets', null, {
          count: negativeCount,
        });
      }
    } catch (err: any) {
      console.error('[CronOps:invariants] Negative wallet check failed:', err.message);
    }

    try {
      const negPriceItems = await pool.query(
        `SELECT count(*)::int AS cnt FROM menu_items WHERE price < 0`
      );
      const negPriceCount = negPriceItems.rows[0]?.cnt ?? 0;
      if (negPriceCount > 0) {
        anomaliesFound += negPriceCount;
        await recordAnomaly('warn', 'negative_menu_item_price', 'menu_items', null, { count: negPriceCount });
      }
    } catch (err: any) {
      console.error('[CronOps:invariants] Menu item price check failed:', err.message);
    }

    try {
      const badOrders = await pool.query(
        `SELECT count(*)::int AS cnt FROM venue_orders WHERE total < 0`
      );
      const badOrderCount = badOrders.rows[0]?.cnt ?? 0;
      if (badOrderCount > 0) {
        anomaliesFound += badOrderCount;
        await recordAnomaly('warn', 'negative_order_total', 'venue_orders', null, { count: badOrderCount });
      }
    } catch (err: any) {
      console.error('[CronOps:invariants] Order total check failed:', err.message);
    }

    try {
      const orphanAssignments = await pool.query(
        `SELECT count(*)::int AS cnt FROM venue_table_assignments
         WHERE table_id IS NOT NULL AND table_id NOT IN (SELECT id FROM venue_tables)`
      );
      const orphanCount = orphanAssignments.rows[0]?.cnt ?? 0;
      if (orphanCount > 0) {
        anomaliesFound += orphanCount;
        await recordAnomaly('warn', 'orphan_table_assignments', 'venue_table_assignments', null, { count: orphanCount });
      }
    } catch (err: any) {
      console.error('[CronOps:invariants] Orphan table assignments check failed:', err.message);
    }

    return {
      rowsAffected: anomaliesFound,
      meta: { anomalies_found: anomaliesFound, anomalies_fixed: anomaliesFixed },
    };
  },
});
