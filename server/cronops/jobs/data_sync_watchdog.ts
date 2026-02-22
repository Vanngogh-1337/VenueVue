import { registerJob } from '../registry';
import { pool } from '../../db';

registerJob({
  jobKey: 'data_sync_watchdog',
  description: 'Backfill missing venue_team_member owner rows, normalize usernames, clean orphaned conversation participants',
  cronExpression: '*/30 * * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'integrity',
  handler: async () => {
    let totalFixed = 0;

    // 1. Backfill missing venue_team_member owner rows
    try {
      const result = await pool.query(`
        INSERT INTO venue_team_members (venue_id, user_id, role)
        SELECT v.id, v.owner_id, 'owner'
        FROM venues v
        WHERE v.owner_id IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM venue_team_members vtm
            WHERE vtm.venue_id = v.id AND vtm.user_id = v.owner_id
          )
        ON CONFLICT DO NOTHING
      `);
      const fixed = result.rowCount ?? 0;
      if (fixed > 0) console.log(`[DataSyncWatchdog] Backfilled ${fixed} missing venue owner team_member rows`);
      totalFixed += fixed;
    } catch (err: any) {
      console.error('[DataSyncWatchdog] venue_team_members backfill error:', err.message);
    }

    // 2. Backfill username_norm for users with username but null username_norm
    try {
      const result = await pool.query(`
        UPDATE users
        SET username_norm = lower(trim(replace(replace(username, '@', ''), '  ', ' ')))
        WHERE username IS NOT NULL AND username_norm IS NULL
      `);
      const fixed = result.rowCount ?? 0;
      if (fixed > 0) console.log(`[DataSyncWatchdog] Backfilled ${fixed} username_norm values`);
      totalFixed += fixed;
    } catch (err: any) {
      console.error('[DataSyncWatchdog] username_norm backfill error:', err.message);
    }

    // 3. Clean orphaned conversation participants (conversations that no longer exist)
    try {
      const result = await pool.query(`
        DELETE FROM conversation_participants
        WHERE conversation_id NOT IN (SELECT id FROM conversations)
      `);
      const fixed = result.rowCount ?? 0;
      if (fixed > 0) console.log(`[DataSyncWatchdog] Cleaned ${fixed} orphaned conversation participants`);
      totalFixed += fixed;
    } catch (err: any) {
      console.error('[DataSyncWatchdog] orphan cleanup error:', err.message);
    }

    return { rowsAffected: totalFixed, meta: { total_fixed: totalFixed } };
  },
});
