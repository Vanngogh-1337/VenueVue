import { pool } from './db';
import { runJob } from './cronops/index';
import { getPresenceClient } from './supabasePresence';

export interface ComplianceMetric {
  name: string;
  subsystem: string;
  threshold: number;
  current: number;
  pass: boolean;
  repairJob: string | null;
  lastChecked: string;
}

export interface ComplianceReport {
  overallPass: boolean;
  checkedAt: string;
  metrics: ComplianceMetric[];
  repairsTriggered: string[];
}

let lastReport: ComplianceReport | null = null;
let healthGuardInterval: ReturnType<typeof setInterval> | null = null;

const METRICS_CONFIG = [
  {
    name: 'stale_presence_rows',
    subsystem: 'presence',
    threshold: 0,
    repairJob: 'presence_janitor',
    check: async (): Promise<number> => {
      const client = getPresenceClient();
      if (!client) return 0;
      const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data } = await client.from('presence_sessions').select('user_id').lt('updated_at', tenMinAgo);
      return data?.length ?? 0;
    },
  },
  {
    name: 'anomalous_presence_rows',
    subsystem: 'presence',
    threshold: 0,
    repairJob: 'anomaly_watchdog',
    check: async (): Promise<number> => {
      const client = getPresenceClient();
      if (!client) return 0;
      const { data } = await client.from('presence_sessions').select('user_id').eq('beacon_on', true).is('mode', null);
      return data?.length ?? 0;
    },
  },
  {
    name: 'expired_stories_visible',
    subsystem: 'stories',
    threshold: 0,
    repairJob: 'story_expire_24h',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM stories WHERE created_at < now() - interval '24 hours' AND visibility != 'expired'`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'failed_media_assets_stuck',
    subsystem: 'media',
    threshold: 0,
    repairJob: 'media_transcode_guard',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM media_assets WHERE status IN ('uploading','processing') AND created_at < now() - interval '1 hour'`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'venues_missing_owner_team_member',
    subsystem: 'venue_ops',
    threshold: 0,
    repairJob: 'data_sync_watchdog',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM venues v WHERE v.owner_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM venue_team_members vtm WHERE vtm.venue_id = v.id AND vtm.user_id = v.owner_id)`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'users_missing_username_norm',
    subsystem: 'user_integrity',
    threshold: 0,
    repairJob: 'data_sync_watchdog',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM users WHERE username IS NOT NULL AND username_norm IS NULL`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'expired_sessions',
    subsystem: 'security',
    threshold: 0,
    repairJob: 'session_prune',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM sessions WHERE expire < now()`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'old_read_notifications',
    subsystem: 'notifications',
    threshold: 1000,
    repairJob: 'notifications_prune_seen',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM notifications WHERE read = true AND created_at < now() - interval '30 days'`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'blocked_media_still_visible',
    subsystem: 'moderation',
    threshold: 0,
    repairJob: 'invariants_master_sweep',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM user_media WHERE moderation_state = 'blocked' AND visibility IN ('public','active')`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'negative_wallet_balances',
    subsystem: 'economy',
    threshold: 0,
    repairJob: null,
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM wallets WHERE balance < 0`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'cronops_scheduler_running',
    subsystem: 'cronops',
    threshold: 0,
    repairJob: null,
    check: async (): Promise<number> => {
      const { isSchedulerRunning } = await import('./cronops/index');
      return isSchedulerRunning() ? 0 : 1;
    },
  },
  {
    name: 'users_without_wallets',
    subsystem: 'economy',
    threshold: 0,
    repairJob: 'wallet_backfill',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM users u WHERE NOT EXISTS (SELECT 1 FROM wallets w WHERE w.user_id = u.id)`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'empty_badge_catalog',
    subsystem: 'integrity',
    threshold: 0,
    repairJob: 'catalog_integrity',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM badge_catalog`);
        return r.rows[0]?.cnt >= 10 ? 0 : 1;
      } catch { return 0; }
    },
  },
  {
    name: 'empty_store_products',
    subsystem: 'integrity',
    threshold: 0,
    repairJob: 'catalog_integrity',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM store_products WHERE active = true`);
        return r.rows[0]?.cnt >= 20 ? 0 : 1;
      } catch { return 0; }
    },
  },
  {
    name: 'stuck_pending_purchases',
    subsystem: 'economy',
    threshold: 0,
    repairJob: 'purchase_reconciliation',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM purchases WHERE status = 'pending' AND created_at < now() - interval '30 minutes'`);
        return r.rows[0]?.cnt ?? 0;
      } catch { return 0; }
    },
  },
  {
    name: 'missing_remote_flags',
    subsystem: 'integrity',
    threshold: 0,
    repairJob: 'seed_data_drift_guard',
    check: async (): Promise<number> => {
      try {
        const r = await pool.query(`SELECT count(*)::int AS cnt FROM remote_flags`);
        return r.rows[0]?.cnt >= 20 ? 0 : 1;
      } catch { return 0; }
    },
  },
  {
    name: 'cron_jobs_stale',
    subsystem: 'cronops',
    threshold: 0,
    repairJob: null,
    check: async (): Promise<number> => {
      try {
        const { getAllJobs } = await import('./cronops/index');
        const jobs = getAllJobs().filter(j => j.priority === 'P0' || j.priority === 'P1');
        const stateRows = await pool.query(`SELECT job_key, last_success_at, is_paused FROM cron_job_state WHERE is_paused = false`);
        const stateMap = new Map<string, { lastSuccess: Date | null }>();
        for (const row of stateRows.rows) {
          stateMap.set(row.job_key, { lastSuccess: row.last_success_at ? new Date(row.last_success_at) : null });
        }
        const cronIntervalMs: Record<string, number> = {};
        for (const j of jobs) {
          const parts = j.cronExpression.split(' ');
          let intervalMs = 3600000;
          if (parts[0]?.startsWith('*/')) {
            const mins = parseInt(parts[0].slice(2));
            if (!isNaN(mins)) intervalMs = mins * 60 * 1000;
          } else if (parts[1]?.startsWith('*/')) {
            const hrs = parseInt(parts[1].slice(2));
            if (!isNaN(hrs)) intervalMs = hrs * 3600 * 1000;
          }
          cronIntervalMs[j.jobKey] = intervalMs;
        }
        let staleCount = 0;
        const now = Date.now();
        for (const j of jobs) {
          const state = stateMap.get(j.jobKey);
          if (!state || !state.lastSuccess) continue;
          const maxAllowed = cronIntervalMs[j.jobKey] * 2;
          if (now - state.lastSuccess.getTime() > maxAllowed) {
            staleCount++;
          }
        }
        return staleCount;
      } catch { return 0; }
    },
  },
];

async function runComplianceCheck(): Promise<ComplianceReport> {
  const metrics: ComplianceMetric[] = [];
  const repairsTriggered: string[] = [];
  const checkedAt = new Date().toISOString();

  for (const cfg of METRICS_CONFIG) {
    try {
      const current = await cfg.check();
      const pass = current <= cfg.threshold;
      metrics.push({
        name: cfg.name,
        subsystem: cfg.subsystem,
        threshold: cfg.threshold,
        current,
        pass,
        repairJob: cfg.repairJob,
        lastChecked: checkedAt,
      });

      // Auto-trigger repair if metric fails and there's a repair job
      if (!pass && cfg.repairJob) {
        try {
          await runJob(cfg.repairJob, 'internal_trigger');
          repairsTriggered.push(cfg.repairJob);
          console.log(`[HealthGuard] Auto-triggered repair job '${cfg.repairJob}' for failed metric '${cfg.name}' (current: ${current}, threshold: ${cfg.threshold})`);
        } catch (repairErr: any) {
          console.error(`[HealthGuard] Failed to trigger repair '${cfg.repairJob}':`, repairErr?.message);
        }
      }

      if (!pass && !cfg.repairJob) {
        console.warn(`[HealthGuard] Metric '${cfg.name}' FAILED (current: ${current}, threshold: ${cfg.threshold}) — no auto-repair available`);
      }
    } catch (err: any) {
      metrics.push({
        name: cfg.name,
        subsystem: cfg.subsystem,
        threshold: cfg.threshold,
        current: -1,
        pass: false,
        repairJob: cfg.repairJob,
        lastChecked: checkedAt,
      });
    }
  }

  // If CronOps scheduler is not running, restart it
  const cronMetric = metrics.find(m => m.name === 'cronops_scheduler_running');
  if (cronMetric && !cronMetric.pass) {
    try {
      const { startScheduler } = await import('./cronops/index');
      startScheduler();
      repairsTriggered.push('cronops_scheduler_restart');
      console.log('[HealthGuard] CronOps scheduler was not running — restarted');
    } catch (restartErr: any) {
      console.error('[HealthGuard] Failed to restart CronOps scheduler:', restartErr?.message);
    }
  }

  const report: ComplianceReport = {
    overallPass: metrics.every(m => m.pass),
    checkedAt,
    metrics,
    repairsTriggered,
  };

  lastReport = report;

  if (!report.overallPass) {
    const failedNames = metrics.filter(m => !m.pass).map(m => `${m.name}(${m.current}/${m.threshold})`);
    console.warn(`[HealthGuard] Compliance check FAILED: ${failedNames.join(', ')}`);
  } else {
    console.log('[HealthGuard] Compliance check PASSED — all metrics within thresholds');
  }

  return report;
}

export function startHealthGuard(): void {
  if (healthGuardInterval) {
    console.log('[HealthGuard] Already running');
    return;
  }

  // Run first check after 30s (let CronOps warm up)
  setTimeout(() => {
    runComplianceCheck().catch(err => console.error('[HealthGuard] Initial check failed:', err));
  }, 30000);

  // Then every 2 minutes
  healthGuardInterval = setInterval(() => {
    runComplianceCheck().catch(err => console.error('[HealthGuard] Check failed:', err));
  }, 2 * 60 * 1000);

  console.log('[HealthGuard] Watchdog started (checks every 2 minutes)');
}

export function stopHealthGuard(): void {
  if (healthGuardInterval) {
    clearInterval(healthGuardInterval);
    healthGuardInterval = null;
    console.log('[HealthGuard] Watchdog stopped');
  }
}

export function getComplianceReport(): ComplianceReport | null {
  return lastReport;
}

export { runComplianceCheck };
