import { pool } from '../db';
import { startPresenceSweeper, stopPresenceSweeper, getSweeperStats } from '../presenceSweeper';

const ANOMALY_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const PASS_JANITOR_INTERVAL_MS = 6 * 60 * 60 * 1000;
const ADVISORY_LOCK_ANOMALY = 8675310;

const HEALTH_CHECK_INTERVAL_MS = 5 * 60 * 1000;

let _anomalyTimer: ReturnType<typeof setInterval> | null = null;
let _passJanitorTimer: ReturnType<typeof setInterval> | null = null;
let _healthCheckTimer: ReturnType<typeof setInterval> | null = null;
let _isRunning = false;
let _lastHealthCheck: {
  timestamp: string;
  warnings: string[];
  totalActive: number;
  staleSessions: number;
  nullCoordsNoVenue: number;
  stalePercent: number;
  shadowUserStatus: { username: string; beaconEnabled: boolean; hasActiveSession: boolean }[];
} | null = null;

async function tryAdvisoryLock(lockId: number): Promise<boolean> {
  try {
    const result = await pool.query(`SELECT pg_try_advisory_lock($1) as locked`, [lockId]);
    return result.rows[0]?.locked === true;
  } catch (err) {
    console.error('[HarmonyBroker] Advisory lock acquire failed:', err);
    return false;
  }
}

async function releaseAdvisoryLock(lockId: number): Promise<void> {
  try {
    await pool.query(`SELECT pg_advisory_unlock($1)`, [lockId]);
  } catch (err) {
    console.error('[HarmonyBroker] Advisory lock release failed:', err);
  }
}

async function runAnomalyWatchdog() {
  const gotLock = await tryAdvisoryLock(ADVISORY_LOCK_ANOMALY);
  if (!gotLock) return;

  try {
    const anomalies: { type: string; userId?: string; details: any }[] = [];

    const beaconNoMode = await pool.query(
      `SELECT user_id FROM presence_sessions_cache WHERE beacon_on = true AND (mode IS NULL OR mode = '') LIMIT 10`
    ).catch(() => ({ rows: [] }));
    
    for (const row of beaconNoMode.rows || []) {
      anomalies.push({ type: 'BEACON_WITHOUT_MODE', userId: row.user_id, details: { fixAction: 'set mode to social' } });
    }

    const nullCoords = await pool.query(
      `SELECT user_id, mode, venue_id, place_id FROM presence_sessions_cache WHERE beacon_on = true AND (lat IS NULL OR lng IS NULL) AND venue_id IS NULL LIMIT 10`
    ).catch(() => ({ rows: [] }));
    
    for (const row of nullCoords.rows || []) {
      anomalies.push({ type: 'GEO_SCOPE_NO_COORDS', userId: row.user_id, details: { mode: row.mode, venue_id: row.venue_id, place_id: row.place_id } });
    }

    if (anomalies.length > 0) {
      for (const a of anomalies) {
        try {
          await pool.query(
            `INSERT INTO presence_anomalies (anomaly_type, user_id, details, detected_at) VALUES ($1, $2, $3, NOW())`,
            [a.type, a.userId || null, JSON.stringify(a.details)]
          );
        } catch (insertErr) {
          console.error('[HarmonyBroker] Failed to insert anomaly record:', insertErr);
        }
      }
      console.log(`[HarmonyBroker] Anomaly watchdog found ${anomalies.length} issues`);
    }
  } catch (err: any) {
    console.error(`[HarmonyBroker] Anomaly watchdog error: ${err.message}`);
  } finally {
    await releaseAdvisoryLock(ADVISORY_LOCK_ANOMALY);
  }
}

async function runPassJanitor() {
  try {
    const result = await pool.query(
      `DELETE FROM dating_passes WHERE expires_at <= NOW()`
    );
    const deleted = result.rowCount || 0;
    if (deleted > 0) {
      console.log(`[HarmonyBroker] Pass janitor cleaned ${deleted} expired passes`);
    }
  } catch (err: any) {
    console.error(`[HarmonyBroker] Pass janitor error: ${err.message}`);
  }
}

export async function writeOutboxEvent(type: string, payload: any, dedupeKey?: string) {
  try {
    if (dedupeKey) {
      await pool.query(
        `INSERT INTO vv_events_outbox (type, payload, dedupe_key, created_at) VALUES ($1, $2, $3, NOW()) ON CONFLICT (dedupe_key) DO NOTHING`,
        [type, JSON.stringify(payload), dedupeKey]
      );
    } else {
      await pool.query(
        `INSERT INTO vv_events_outbox (type, payload, created_at) VALUES ($1, $2, NOW())`,
        [type, JSON.stringify(payload)]
      );
    }
  } catch (err) {
    console.error('[HarmonyBroker] writeOutboxEvent failed:', err);
  }
}

async function runHealthCheck() {
  try {
    const totalActiveResult = await pool.query(
      `SELECT COUNT(*) as count FROM presence_sessions_cache WHERE beacon_on = true`
    ).catch(() => ({ rows: [{ count: '0' }] }));
    const totalActive = parseInt(totalActiveResult.rows[0]?.count || '0');

    const staleResult = await pool.query(
      `SELECT COUNT(*) as count FROM presence_sessions_cache WHERE beacon_on = true AND updated_at < NOW() - INTERVAL '3 minutes'`
    ).catch(() => ({ rows: [{ count: '0' }] }));
    const staleSessions = parseInt(staleResult.rows[0]?.count || '0');

    const nullCoordsResult = await pool.query(
      `SELECT COUNT(*) as count FROM presence_sessions_cache WHERE beacon_on = true AND (lat IS NULL OR lng IS NULL) AND venue_id IS NULL`
    ).catch(() => ({ rows: [{ count: '0' }] }));
    const nullCoordsNoVenue = parseInt(nullCoordsResult.rows[0]?.count || '0');

    const stalePercent = totalActive > 0 ? Math.round((staleSessions / totalActive) * 100) : 0;
    const warnings: string[] = [];

    if (stalePercent > 50) {
      const msg = `${stalePercent}% of active sessions are stale (${staleSessions}/${totalActive})`;
      warnings.push(msg);
      console.warn(`[HarmonyBroker] WARNING: ${msg}`);
    }
    if (nullCoordsNoVenue > 0) {
      warnings.push(`${nullCoordsNoVenue} sessions have no GPS coordinates and no venue`);
    }

    const shadowUsernames = ['bmorexbetty', 'Paris_pete', 'shadow_tester'];
    const shadowUserStatus: { username: string; beaconEnabled: boolean; hasActiveSession: boolean }[] = [];

    for (const username of shadowUsernames) {
      try {
        const userResult = await pool.query(
          `SELECT id, beacon_enabled FROM users WHERE username = $1`, [username]
        );
        if (userResult.rows.length > 0) {
          const user = userResult.rows[0];
          const beaconEnabled = user.beacon_enabled === true;
          let hasActiveSession = false;
          if (beaconEnabled) {
            const sessionResult = await pool.query(
              `SELECT COUNT(*) as count FROM presence_sessions_cache WHERE user_id = $1 AND beacon_on = true`,
              [String(user.id)]
            );
            hasActiveSession = parseInt(sessionResult.rows[0]?.count || '0') > 0;
            if (!hasActiveSession) {
              console.log(`[HarmonyBroker] NOTICE: Shadow user '${username}' has beacon_enabled=true but no active presence session (normal if not mirroring)`);
            }
          }
          shadowUserStatus.push({ username, beaconEnabled, hasActiveSession });
        } else {
          shadowUserStatus.push({ username, beaconEnabled: false, hasActiveSession: false });
        }
      } catch (err) {
        console.error(`[HarmonyBroker] Shadow user check failed for '${username}':`, err);
        shadowUserStatus.push({ username, beaconEnabled: false, hasActiveSession: false });
      }
    }

    _lastHealthCheck = {
      timestamp: new Date().toISOString(),
      warnings,
      totalActive,
      staleSessions,
      nullCoordsNoVenue,
      stalePercent,
      shadowUserStatus,
    };
  } catch (err: any) {
    console.error(`[HarmonyBroker] Health check error: ${err.message}`);
  }
}

export function getLastHealthCheck() {
  return _lastHealthCheck;
}

export function getHarmonyBrokerStatus() {
  return {
    isRunning: _isRunning,
    sweeper: getSweeperStats(),
    anomalyWatchdogActive: _anomalyTimer !== null,
    passJanitorActive: _passJanitorTimer !== null,
    lastHealthCheck: _lastHealthCheck,
  };
}

export function startHarmonyBroker() {
  if (_isRunning) return;
  _isRunning = true;

  startPresenceSweeper();

  _anomalyTimer = setInterval(runAnomalyWatchdog, ANOMALY_CHECK_INTERVAL_MS);
  setTimeout(() => runAnomalyWatchdog(), 10000);

  _passJanitorTimer = setInterval(runPassJanitor, PASS_JANITOR_INTERVAL_MS);
  setTimeout(() => runPassJanitor(), 15000);

  _healthCheckTimer = setInterval(runHealthCheck, HEALTH_CHECK_INTERVAL_MS);
  setTimeout(() => runHealthCheck(), 20000);

  console.log('[HarmonyBroker] Started — sweeper + anomaly watchdog + pass janitor + health check');
}

export function stopHarmonyBroker() {
  _isRunning = false;
  stopPresenceSweeper();
  if (_anomalyTimer) { clearInterval(_anomalyTimer); _anomalyTimer = null; }
  if (_passJanitorTimer) { clearInterval(_passJanitorTimer); _passJanitorTimer = null; }
  if (_healthCheckTimer) { clearInterval(_healthCheckTimer); _healthCheckTimer = null; }
  console.log('[HarmonyBroker] Stopped');
}
