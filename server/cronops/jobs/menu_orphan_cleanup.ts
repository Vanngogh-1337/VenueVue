import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'menu_orphan_cleanup',
  description: 'Clean orphaned menu sections (no parent version) and menu items (no parent section)',
  cronExpression: '0 5 * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'venue_ops',
  handler: async () => {
    let totalCleaned = 0;
    try {
      const orphanItems = await pool.query(
        `DELETE FROM menu_items
         WHERE menu_section_id NOT IN (SELECT id FROM menu_sections)
         RETURNING id`
      );
      totalCleaned += orphanItems.rowCount ?? 0;

      const orphanSections = await pool.query(
        `DELETE FROM menu_sections
         WHERE menu_version_id NOT IN (SELECT id FROM menu_versions)
         RETURNING id`
      );
      totalCleaned += orphanSections.rowCount ?? 0;

      return {
        rowsAffected: totalCleaned,
        meta: {
          orphan_items_removed: orphanItems.rowCount ?? 0,
          orphan_sections_removed: orphanSections.rowCount ?? 0,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'table not found' } };
      }
      throw err;
    }
  },
});
