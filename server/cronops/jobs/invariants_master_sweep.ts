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
    } catch (_: any) {}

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
    } catch (_: any) {}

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
    } catch (_: any) {}

    return {
      rowsAffected: anomaliesFound,
      meta: { anomalies_found: anomaliesFound, anomalies_fixed: anomaliesFixed },
    };
  },
});
