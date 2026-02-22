import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'seed_data_drift_guard',
  description: 'Detect and repair missing remote_flags and accidentally deactivated essential store products',
  cronExpression: '0 * * * *',
  timeoutMs: 60000,
  priority: 'P1',
  subsystem: 'integrity',
  handler: async () => {
    let totalFixed = 0;
    let flagsReseeded = false;
    let boostsReactivated = 0;

    try {
      const flagResult = await pool.query('SELECT COUNT(*)::int AS cnt FROM remote_flags');
      const flagCount = flagResult.rows[0]?.cnt ?? 0;
      if (flagCount < 20) {
        console.log(`[SeedDataDriftGuard] remote_flags has ${flagCount} rows (expected >= 20), re-seeding essential data...`);
        await import('../../seedEssentialData').then(m => m.seedEssentialData());
        flagsReseeded = true;
        totalFixed++;
      }
    } catch (err: any) {
      console.error('[SeedDataDriftGuard] remote_flags check error:', err.message);
    }

    try {
      const result = await pool.query(`
        UPDATE store_products
        SET active = true
        WHERE slug LIKE 'boost_%' AND active = false
      `);
      boostsReactivated = result.rowCount ?? 0;
      if (boostsReactivated > 0) {
        console.log(`[SeedDataDriftGuard] Reactivated ${boostsReactivated} deactivated boost products`);
        totalFixed += boostsReactivated;
      }
    } catch (err: any) {
      console.error('[SeedDataDriftGuard] boost reactivation error:', err.message);
    }

    if (flagsReseeded || boostsReactivated > 0) {
      console.log(`[SeedDataDriftGuard] Repaired: flags_reseeded=${flagsReseeded}, boosts_reactivated=${boostsReactivated}`);
    }

    return { rowsAffected: totalFixed, meta: { flags_reseeded: flagsReseeded, boosts_reactivated: boostsReactivated } };
  },
});
