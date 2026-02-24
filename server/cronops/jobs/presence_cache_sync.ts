import { registerJob } from '../registry';
import { pool } from '../../db';
import { isRedisEnabled, setPresence as redisSetPresence, deletePresence as redisDeletePresence } from '../../redis';

registerJob({
  jobKey: 'presence_cache_sync',
  description: 'Sync presence data from Supabase presence_sessions into local presence_sessions_cache and Redis for fast queries',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'presence',
  handler: async () => {
    let synced = 0;
    let removed = 0;
    let redisSynced = 0;

    try {
      const { getAllPresenceRowsUnfiltered } = await import('../../supabasePresence');
      const { rows, error } = await getAllPresenceRowsUnfiltered();

      if (error || !rows) {
        return { rowsAffected: 0, meta: { error: error || 'no rows returned' } };
      }

      const activeUserIds = new Set<string>();

      for (const row of rows) {
        if (!row.user_id) continue;
        activeUserIds.add(row.user_id);

        try {
          await pool.query(`
            INSERT INTO presence_sessions_cache (user_id, beacon_on, mode, presence, venue_id, place_id, lat, lng, accuracy_m, boost_active, updated_at, synced_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
              beacon_on = EXCLUDED.beacon_on,
              mode = EXCLUDED.mode,
              presence = EXCLUDED.presence,
              venue_id = EXCLUDED.venue_id,
              place_id = EXCLUDED.place_id,
              lat = EXCLUDED.lat,
              lng = EXCLUDED.lng,
              accuracy_m = EXCLUDED.accuracy_m,
              boost_active = EXCLUDED.boost_active,
              updated_at = EXCLUDED.updated_at,
              synced_at = NOW()
          `, [
            row.user_id,
            row.beacon_on ?? false,
            row.mode || null,
            row.presence || null,
            row.venue_id || null,
            row.place_id || null,
            row.lat ?? null,
            row.lng ?? null,
            row.accuracy_m ?? null,
            row.boost_active ?? false,
            row.updated_at || new Date().toISOString(),
          ]);
          synced++;

          if (isRedisEnabled() && row.beacon_on && row.lat != null && row.lng != null) {
            try {
              const userId = parseInt(row.user_id);
              if (!isNaN(userId)) {
                await redisSetPresence(userId, {
                  lat: row.lat,
                  lng: row.lng,
                  venueId: row.venue_id ? parseInt(row.venue_id) : undefined,
                  status: row.presence || 'active',
                }, 180);
                redisSynced++;
              }
            } catch (redisErr) {
              console.error(`[PresenceCacheSync] Redis set failed for user ${row.user_id}:`, redisErr);
            }
          }
        } catch (err: any) {
          console.error(`[PresenceCacheSync] Error syncing user ${row.user_id}:`, err.message);
        }
      }

      if (isRedisEnabled()) {
        for (const row of rows) {
          if (!row.user_id || row.beacon_on) continue;
          try {
            const userId = parseInt(row.user_id);
            if (!isNaN(userId)) {
              await redisDeletePresence(userId);
            }
          } catch (err) {
            console.error(`[PresenceCacheSync] Redis delete failed for user ${row.user_id}:`, err);
          }
        }
      }

      try {
        if (activeUserIds.size > 0) {
          const placeholders = Array.from(activeUserIds).map((_, i) => `$${i + 1}`).join(',');
          const result = await pool.query(
            `DELETE FROM presence_sessions_cache WHERE user_id NOT IN (${placeholders})`,
            Array.from(activeUserIds)
          );
          removed = result.rowCount ?? 0;
        } else {
          const result = await pool.query(`DELETE FROM presence_sessions_cache`);
          removed = result.rowCount ?? 0;
        }
      } catch (err: any) {
        console.error('[PresenceCacheSync] Cleanup error:', err.message);
      }

      if (synced > 0 || removed > 0) {
        console.log(`[PresenceCacheSync] Synced ${synced} rows (${redisSynced} to Redis), removed ${removed} stale cache entries`);
      }
    } catch (err: any) {
      console.error('[PresenceCacheSync] Sync failed:', err.message);
      return { rowsAffected: 0, meta: { error: err.message } };
    }

    return { rowsAffected: synced, meta: { synced, removed, redisSynced } };
  },
});
