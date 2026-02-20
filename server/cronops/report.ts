import { db } from '../db';
import { systemHealthSnapshots, cronRuns, cronJobState, dataAnomalies } from '@shared/schema';
import { desc, eq, sql, and, gte } from 'drizzle-orm';

export interface CronOpsHealthReport {
  overallSeverity: 'ok' | 'warn' | 'degraded' | 'critical';
  totalJobs: number;
  pausedJobs: number;
  recentFailures: number;
  recentSuccesses: number;
  openAnomalies: number;
  jobStates: Array<{
    jobKey: string;
    isPaused: boolean;
    failureCount: number;
    lastSuccessAt: string | null;
    lastFailureAt: string | null;
  }>;
  recentRuns: Array<{
    id: number;
    jobKey: string;
    status: string;
    startedAt: string;
    durationMs: number | null;
    rowsAffected: number | null;
    error: string | null;
  }>;
  recentSnapshots: Array<{
    id: number;
    severity: string;
    subsystem: string;
    summary: string;
    createdAt: string;
  }>;
}

export async function generateHealthReport(): Promise<CronOpsHealthReport> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [states, runs, snapshots, anomalyCount] = await Promise.all([
    db.select().from(cronJobState),
    db.select().from(cronRuns)
      .where(gte(cronRuns.startedAt, oneDayAgo))
      .orderBy(desc(cronRuns.startedAt))
      .limit(100),
    db.select().from(systemHealthSnapshots)
      .orderBy(desc(systemHealthSnapshots.createdAt))
      .limit(20),
    db.select({ count: sql<number>`count(*)::int` }).from(dataAnomalies)
      .where(sql`${dataAnomalies.resolvedAt} IS NULL`),
  ]);

  const pausedJobs = states.filter(s => s.isPaused).length;
  const recentFailures = runs.filter(r => r.status === 'failed').length;
  const recentSuccesses = runs.filter(r => r.status === 'success').length;
  const openAnomalies = anomalyCount[0]?.count ?? 0;

  const criticalStates = states.filter(s => (s.failureCount ?? 0) >= 5);
  let overallSeverity: 'ok' | 'warn' | 'degraded' | 'critical' = 'ok';
  if (criticalStates.length > 0) overallSeverity = 'critical';
  else if (recentFailures > 10) overallSeverity = 'degraded';
  else if (recentFailures > 3) overallSeverity = 'warn';

  return {
    overallSeverity,
    totalJobs: states.length,
    pausedJobs,
    recentFailures,
    recentSuccesses,
    openAnomalies,
    jobStates: states.map(s => ({
      jobKey: s.jobKey,
      isPaused: s.isPaused ?? false,
      failureCount: s.failureCount ?? 0,
      lastSuccessAt: s.lastSuccessAt?.toISOString() ?? null,
      lastFailureAt: s.lastFailureAt?.toISOString() ?? null,
    })),
    recentRuns: runs.map(r => ({
      id: r.id,
      jobKey: r.jobKey,
      status: r.status,
      startedAt: r.startedAt.toISOString(),
      durationMs: r.durationMs,
      rowsAffected: r.rowsAffected,
      error: r.error,
    })),
    recentSnapshots: snapshots.map(s => ({
      id: s.id,
      severity: s.severity,
      subsystem: s.subsystem,
      summary: s.summary,
      createdAt: s.createdAt?.toISOString() ?? '',
    })),
  };
}

export async function writeHealthSnapshot(
  severity: 'ok' | 'warn' | 'degraded' | 'critical',
  subsystem: string,
  summary: string,
  metrics: Record<string, unknown> = {}
): Promise<void> {
  await db.insert(systemHealthSnapshots).values({
    severity,
    subsystem,
    summary,
    metrics,
  });
}

export async function recordAnomaly(
  severity: 'warn' | 'critical',
  type: string,
  entityType: string,
  entityId: number | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  await db.insert(dataAnomalies).values({
    severity,
    type,
    entityType,
    entityId,
    details,
  });
}
