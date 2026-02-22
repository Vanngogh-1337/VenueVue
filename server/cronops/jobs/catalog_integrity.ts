import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'catalog_integrity',
  description: 'Verify essential catalogs (badges, chips, gifts, store_products) have data and re-seed if empty',
  cronExpression: '*/30 * * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'integrity',
  handler: async () => {
    let totalReseeded = 0;
    const reseeded: string[] = [];

    try {
      const badgeResult = await pool.query('SELECT COUNT(*)::int AS cnt FROM badge_catalog');
      const badgeCount = badgeResult.rows[0]?.cnt ?? 0;
      if (badgeCount < 10) {
        console.log(`[CatalogIntegrity] badge_catalog has ${badgeCount} rows (expected >= 10), re-seeding...`);
        await import('../../seedBadgeCatalog').then(m => m.seedBadgeCatalog());
        reseeded.push('badge_catalog');
        totalReseeded++;
      }
    } catch (err: any) {
      console.error('[CatalogIntegrity] badge_catalog check error:', err.message);
    }

    try {
      const chipResult = await pool.query('SELECT COUNT(*)::int AS cnt FROM chip_catalog');
      const chipCount = chipResult.rows[0]?.cnt ?? 0;
      if (chipCount < 100) {
        console.log(`[CatalogIntegrity] chip_catalog has ${chipCount} rows (expected >= 100), re-seeding...`);
        await import('../../seedChipCatalog').then(m => m.seedChipCatalog());
        reseeded.push('chip_catalog');
        totalReseeded++;
      }
    } catch (err: any) {
      console.error('[CatalogIntegrity] chip_catalog check error:', err.message);
    }

    try {
      const giftsResult = await pool.query('SELECT COUNT(*)::int AS cnt FROM gifts_catalog');
      const giftsCount = giftsResult.rows[0]?.cnt ?? 0;
      if (giftsCount < 3) {
        console.log(`[CatalogIntegrity] gifts_catalog has ${giftsCount} rows (expected >= 3), re-seeding...`);
        await import('../../seedGiftsCatalog').then(m => m.seedGiftsCatalog());
        reseeded.push('gifts_catalog');
        totalReseeded++;
      }
    } catch (err: any) {
      console.error('[CatalogIntegrity] gifts_catalog check error:', err.message);
    }

    try {
      const storeResult = await pool.query('SELECT COUNT(*)::int AS cnt FROM store_products');
      const storeCount = storeResult.rows[0]?.cnt ?? 0;
      if (storeCount < 20) {
        console.log(`[CatalogIntegrity] store_products has ${storeCount} rows (expected >= 20), re-seeding...`);
        await import('../../seedStoreProducts').then(m => m.seedDefaultProducts());
        reseeded.push('store_products');
        totalReseeded++;
      }
    } catch (err: any) {
      console.error('[CatalogIntegrity] store_products check error:', err.message);
    }

    if (reseeded.length > 0) {
      console.log(`[CatalogIntegrity] Re-seeded ${reseeded.length} catalogs: ${reseeded.join(', ')}`);
    }

    return { rowsAffected: totalReseeded, meta: { reseeded } };
  },
});
