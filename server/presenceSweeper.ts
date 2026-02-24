import { pool } from './db';
import { 
  isPresenceAvailable, 
  getAllPresenceRows, 
  refreshPresenceRow, 
  markPresenceInactive,
  upsertPresence,
  getAllPresenceRowsUnfiltered
} from './supabasePresence';

const SWEEPER_INTERVAL_MS = 60_000;
const PRESENCE_TTL_SEC = 180;
const RECENTLY_ACTIVE_WINDOW_SEC = 600;
const STALE_CLEANUP_SEC = 600;
const ADVISORY_LOCK_ID = 8675309;

let _sweeperTimer: ReturnType<typeof setInterval> | null = null;
let _isRunning = false;
let _lastRunStats = { 
  staleRefreshed: 0, staleDeactivated: 0, coordsPatched: 0, 
  invariantsRepaired: 0, errors: 0, lastRun: '', 
  activeCount: 0, removedStaleCount: 0, anomalies: [] as string[]
};

export function getSweeperStats() {
  return { ..._lastRunStats, isRunning: _isRunning };
}

async function tryAdvisoryLock(): Promise<boolean> {
  try {
    const result = await pool.query(`SELECT pg_try_advisory_lock($1) as locked`, [ADVISORY_LOCK_ID]);
    return result.rows[0]?.locked === true;
  } catch {
    return false;
  }
}

async function releaseAdvisoryLock(): Promise<void> {
  try {
    await pool.query(`SELECT pg_advisory_unlock($1)`, [ADVISORY_LOCK_ID]);
  } catch (err) {
    console.error('[PresenceJanitor] Advisory lock release failed:', err);
  }
}

async function runSweep() {
  if (!isPresenceAvailable()) return;
  if (_isRunning) return;
  
  const gotLock = await tryAdvisoryLock();
  if (!gotLock) {
    console.log('[PresenceJanitor] Another instance holds the lock, skipping');
    return;
  }
  
  _isRunning = true;
  const stats = { 
    staleRefreshed: 0, staleDeactivated: 0, coordsPatched: 0, 
    invariantsRepaired: 0, errors: 0, activeCount: 0, removedStaleCount: 0,
    anomalies: [] as string[]
  };

  try {
    const { rows, error } = await getAllPresenceRows();
    if (error) {
      stats.anomalies.push(`FETCH_ERROR: ${error}`);
      return;
    }
    
    stats.activeCount = rows.length;
    const now = Date.now();
    const ttlCutoff = now - PRESENCE_TTL_SEC * 1000;
    const activeWindow = now - RECENTLY_ACTIVE_WINDOW_SEC * 1000;

    for (const row of rows) {
      try {
        const rowUpdated = new Date(row.updated_at).getTime();
        const isStale = rowUpdated < ttlCutoff;
        const hasNullCoords = row.lat === null || row.lng === null;
        const userId = parseInt(row.user_id);
        
        if (!row.user_id) {
          stats.anomalies.push(`NULL_USER_ID row detected`);
          stats.invariantsRepaired++;
          continue;
        }
        
        if (row.beacon_on && !row.mode) {
          await upsertPresence({
            user_id: row.user_id,
            beacon_on: false,
            mode: 'social',
            presence: row.presence || 'off_grid',
            venue_id: row.venue_id,
            place_id: row.place_id,
            lat: row.lat,
            lng: row.lng,
            accuracy_m: row.accuracy_m,
            boost_active: row.boost_active,
          });
          stats.invariantsRepaired++;
          stats.anomalies.push(`BEACON_WITHOUT_MODE: fixed user ${row.user_id}`);
          continue;
        }

        if (!isStale && !hasNullCoords) continue;

        const pgResult = await pool.query(
          `SELECT id, username, beacon_enabled, beacon_mode, latitude, longitude, last_seen_at 
           FROM users WHERE id = $1`, [userId]
        );

        if (!pgResult.rows.length) {
          if (isStale) {
            await markPresenceInactive(row.user_id);
            stats.staleDeactivated++;
            stats.removedStaleCount++;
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
            } else {
              stats.errors++;
            }
          } else {
            await markPresenceInactive(row.user_id);
            stats.staleDeactivated++;
            stats.removedStaleCount++;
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
          }
        }
      } catch (rowErr: any) {
        stats.errors++;
        stats.anomalies.push(`ROW_ERROR ${row.user_id}: ${rowErr.message}`);
      }
    }

    _lastRunStats = { ...stats, lastRun: new Date().toISOString() };
    const total = stats.staleRefreshed + stats.staleDeactivated + stats.coordsPatched + stats.invariantsRepaired;
    if (total > 0 || stats.anomalies.length > 0) {
      console.log(`[PresenceJanitor] Sweep: active=${stats.activeCount} refreshed=${stats.staleRefreshed} deactivated=${stats.staleDeactivated} coordsPatched=${stats.coordsPatched} repaired=${stats.invariantsRepaired} errors=${stats.errors}`);
    }
  } catch (err: any) {
    console.error(`[PresenceJanitor] Sweep failed: ${err.message}`);
    stats.anomalies.push(`SWEEP_FAILED: ${err.message}`);
  } finally {
    _isRunning = false;
    await releaseAdvisoryLock();
  }
}

export function startPresenceSweeper(): void {
  if (_sweeperTimer) return;
  console.log(`[PresenceJanitor] Starting (interval=${SWEEPER_INTERVAL_MS / 1000}s, ttl=${PRESENCE_TTL_SEC}s, activeWindow=${RECENTLY_ACTIVE_WINDOW_SEC}s)`);
  setTimeout(() => runSweep(), 5000);
  _sweeperTimer = setInterval(runSweep, SWEEPER_INTERVAL_MS);
}

export function stopPresenceSweeper(): void {
  if (_sweeperTimer) {
    clearInterval(_sweeperTimer);
    _sweeperTimer = null;
    console.log('[PresenceJanitor] Stopped');
  }
}
