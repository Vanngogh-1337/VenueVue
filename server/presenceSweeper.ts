import { pool } from './db';
import { 
  isPresenceAvailable, 
  getAllPresenceRows, 
  refreshPresenceRow, 
  markPresenceInactive,
  upsertPresence
} from './supabasePresence';

const SWEEPER_INTERVAL_MS = 60_000;
const PRESENCE_TTL_SEC = 180;
const RECENTLY_ACTIVE_WINDOW_SEC = 600;

let _sweeperTimer: ReturnType<typeof setInterval> | null = null;
let _isRunning = false;
let _lastRunStats = { staleRefreshed: 0, staleDeactivated: 0, coordsPatched: 0, errors: 0, lastRun: '' };

export function getSweeperStats() {
  return { ..._lastRunStats, isRunning: _isRunning };
}

async function runSweep() {
  if (!isPresenceAvailable()) return;
  if (_isRunning) return;
  _isRunning = true;

  const stats = { staleRefreshed: 0, staleDeactivated: 0, coordsPatched: 0, errors: 0 };

  try {
    const { rows, error } = await getAllPresenceRows();
    if (error || !rows.length) {
      _isRunning = false;
      return;
    }

    const now = Date.now();
    const ttlCutoff = now - PRESENCE_TTL_SEC * 1000;
    const activeWindow = now - RECENTLY_ACTIVE_WINDOW_SEC * 1000;

    for (const row of rows) {
      try {
        const rowUpdated = new Date(row.updated_at).getTime();
        const isStale = rowUpdated < ttlCutoff;
        const hasNullCoords = row.lat === null || row.lng === null;
        const userId = parseInt(row.user_id);

        if (!isStale && !hasNullCoords) continue;

        const pgResult = await pool.query(
          `SELECT id, username, beacon_enabled, beacon_mode, latitude, longitude, last_seen_at 
           FROM users WHERE id = $1`, [userId]
        );

        if (!pgResult.rows.length) {
          if (isStale) {
            await markPresenceInactive(row.user_id);
            stats.staleDeactivated++;
            console.log(`[PresenceSweeper] Deactivated unknown user ${row.user_id}`);
          }
          continue;
        }

        const pgUser = pgResult.rows[0];
        const pgLat = pgUser.latitude ? parseFloat(pgUser.latitude) : null;
        const pgLng = pgUser.longitude ? parseFloat(pgUser.longitude) : null;
        const pgLastSeen = pgUser.last_seen_at ? new Date(pgUser.last_seen_at).getTime() : 0;
        const isRecentlyActive = pgLastSeen > activeWindow;
        const hasBeacon = pgUser.beacon_enabled === true;

        if (isStale) {
          if (hasBeacon && isRecentlyActive && pgLat && pgLng) {
            const result = await refreshPresenceRow(row.user_id, pgLat, pgLng, pgUser.beacon_mode || row.mode);
            if (result.ok) {
              stats.staleRefreshed++;
              console.log(`[PresenceSweeper] Refreshed stale presence for ${pgUser.username} (${row.user_id}) from PG coords`);
            } else {
              stats.errors++;
              console.warn(`[PresenceSweeper] Failed to refresh ${pgUser.username}: ${result.error}`);
            }
          } else {
            await markPresenceInactive(row.user_id);
            stats.staleDeactivated++;
            console.log(`[PresenceSweeper] Deactivated stale user ${pgUser.username} (beacon=${hasBeacon}, recentlyActive=${isRecentlyActive})`);
          }
        } else if (hasNullCoords && pgLat && pgLng) {
          const result = await upsertPresence({
            user_id: row.user_id,
            beacon_on: row.beacon_on,
            mode: row.mode,
            presence: row.presence,
            venue_id: row.venue_id,
            place_id: row.place_id,
            lat: pgLat,
            lng: pgLng,
            accuracy_m: row.accuracy_m,
            boost_active: row.boost_active,
          });
          if (result.ok) {
            stats.coordsPatched++;
            console.log(`[PresenceSweeper] Patched null coords for ${pgUser.username} from PG (${pgLat}, ${pgLng})`);
          }
        }
      } catch (rowErr: any) {
        stats.errors++;
        console.warn(`[PresenceSweeper] Error processing row ${row.user_id}: ${rowErr.message}`);
      }
    }

    _lastRunStats = { ...stats, lastRun: new Date().toISOString() };
    const total = stats.staleRefreshed + stats.staleDeactivated + stats.coordsPatched;
    if (total > 0) {
      console.log(`[PresenceSweeper] Sweep complete: refreshed=${stats.staleRefreshed}, deactivated=${stats.staleDeactivated}, coordsPatched=${stats.coordsPatched}, errors=${stats.errors}`);
    }
  } catch (err: any) {
    console.error(`[PresenceSweeper] Sweep failed: ${err.message}`);
  } finally {
    _isRunning = false;
  }
}

export function startPresenceSweeper(): void {
  if (_sweeperTimer) return;
  
  console.log(`[PresenceSweeper] Starting self-healing sweeper (interval=${SWEEPER_INTERVAL_MS / 1000}s, ttl=${PRESENCE_TTL_SEC}s, activeWindow=${RECENTLY_ACTIVE_WINDOW_SEC}s)`);
  
  setTimeout(() => runSweep(), 5000);
  
  _sweeperTimer = setInterval(runSweep, SWEEPER_INTERVAL_MS);
}

export function stopPresenceSweeper(): void {
  if (_sweeperTimer) {
    clearInterval(_sweeperTimer);
    _sweeperTimer = null;
    console.log('[PresenceSweeper] Stopped');
  }
}
