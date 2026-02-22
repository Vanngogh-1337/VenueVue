import { pool } from '../db';
import { startPresenceSweeper, stopPresenceSweeper, getSweeperStats } from '../presenceSweeper';

const ANOMALY_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const PASS_JANITOR_INTERVAL_MS = 6 * 60 * 60 * 1000;
const ADVISORY_LOCK_ANOMALY = 8675310;

let _anomalyTimer: ReturnType<typeof setInterval> | null = null;
let _passJanitorTimer: ReturnType<typeof setInterval> | null = null;
let _isRunning = false;

async function tryAdvisoryLock(lockId: number): Promise<boolean> {
  try {
    const result = await pool.query(`SELECT pg_try_advisory_lock($1) as locked`, [lockId]);
    return result.rows[0]?.locked === true;
  } catch {
    return false;
  }
}

async function releaseAdvisoryLock(lockId: number): Promise<void> {
  try {
    await pool.query(`SELECT pg_advisory_unlock($1)`, [lockId]);
  } catch {}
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
        } catch {}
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
  } catch {}
}

export function getHarmonyBrokerStatus() {
  return {
    isRunning: _isRunning,
    sweeper: getSweeperStats(),
    anomalyWatchdogActive: _anomalyTimer !== null,
    passJanitorActive: _passJanitorTimer !== null,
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

  console.log('[HarmonyBroker] Started — sweeper + anomaly watchdog + pass janitor');
}

export function stopHarmonyBroker() {
  _isRunning = false;
  stopPresenceSweeper();
  if (_anomalyTimer) { clearInterval(_anomalyTimer); _anomalyTimer = null; }
  if (_passJanitorTimer) { clearInterval(_passJanitorTimer); _passJanitorTimer = null; }
  console.log('[HarmonyBroker] Stopped');
}
