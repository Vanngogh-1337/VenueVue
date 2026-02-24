import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'referential_integrity_scan',
  description: 'Scan for broken foreign key references across all major tables',
  cronExpression: '0 6 * * *',
  timeoutMs: 120000,
  priority: 'P1',
  subsystem: 'integrity',
  handler: async () => {
    let totalAnomalies = 0;

    const checks = [
      { name: 'venue_events_no_venue', query: `SELECT count(*)::int AS cnt FROM venue_events WHERE venue_id NOT IN (SELECT id FROM venues)` },
      { name: 'menu_versions_no_venue', query: `SELECT count(*)::int AS cnt FROM menu_versions WHERE venue_id NOT IN (SELECT id FROM venues)` },
      { name: 'menu_sections_no_version', query: `SELECT count(*)::int AS cnt FROM menu_sections WHERE menu_version_id NOT IN (SELECT id FROM menu_versions)` },
      { name: 'menu_items_no_section', query: `SELECT count(*)::int AS cnt FROM menu_items WHERE menu_section_id NOT IN (SELECT id FROM menu_sections)` },
      { name: 'venue_orders_no_venue', query: `SELECT count(*)::int AS cnt FROM venue_orders WHERE venue_id NOT IN (SELECT id FROM venues)` },
      { name: 'table_assignments_no_venue', query: `SELECT count(*)::int AS cnt FROM venue_table_assignments WHERE venue_id NOT IN (SELECT id FROM venues)` },
      { name: 'support_tickets_no_user', query: `SELECT count(*)::int AS cnt FROM support_tickets WHERE user_id NOT IN (SELECT id FROM users)` },
      { name: 'gcal_tokens_no_user', query: `SELECT count(*)::int AS cnt FROM user_google_calendar_tokens WHERE user_id NOT IN (SELECT id FROM users)` },
      { name: 'venue_members_no_venue', query: `SELECT count(*)::int AS cnt FROM venue_members WHERE venue_id NOT IN (SELECT id FROM venues)` },
      { name: 'venue_members_no_user', query: `SELECT count(*)::int AS cnt FROM venue_members WHERE user_id NOT IN (SELECT id FROM users)` },
      { name: 'regional_bulletins_no_venue', query: `SELECT count(*)::int AS cnt FROM regional_bulletins WHERE venue_id IS NOT NULL AND venue_id NOT IN (SELECT id FROM venues)` },
      { name: 'venue_team_no_venue', query: `SELECT count(*)::int AS cnt FROM venue_team_members WHERE venue_id NOT IN (SELECT id FROM venues)` },
      { name: 'venue_team_no_user', query: `SELECT count(*)::int AS cnt FROM venue_team_members WHERE user_id NOT IN (SELECT id FROM users)` },
      { name: 'purchases_no_user', query: `SELECT count(*)::int AS cnt FROM purchases WHERE user_id NOT IN (SELECT id FROM users)` },
      { name: 'wallet_ledger_no_wallet', query: `SELECT count(*)::int AS cnt FROM wallet_ledger WHERE wallet_id NOT IN (SELECT id FROM wallets)` },
    ];

    for (const check of checks) {
      try {
        const result = await pool.query(check.query);
        const cnt = result.rows[0]?.cnt ?? 0;
        if (cnt > 0) {
          totalAnomalies += cnt;
          await recordAnomaly('warn', check.name, check.name.split('_')[0], null, { count: cnt });
        }
      } catch (err: any) {
        console.error(`[CronOps:referential_integrity] Check '${check.name}' failed:`, err.message);
      }
    }

    return {
      rowsAffected: totalAnomalies,
      meta: { checks_run: checks.length, anomalies_found: totalAnomalies },
    };
  },
});
