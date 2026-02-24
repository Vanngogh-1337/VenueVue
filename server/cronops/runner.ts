import { db, INSTANCE_ID } from '../db';
import { cronRuns, cronJobState, systemHealthSnapshots } from '@shared/schema';
import { eq, sql } from 'drizzle-orm';
import { acquireJobLock, releaseJobLock } from './locks';
import { getJob, type JobResult } from './registry';

type RunSource = 'scheduler' | 'manual' | 'internal_trigger';

const FAILURE_THRESHOLD = 5;

export async function runJob(jobKey: string, source: RunSource): Promise<{ status: string; durationMs: number; result?: JobResult; error?: string }> {
  const def = getJob(jobKey);
  if (!def) {
    return { status: 'failed', durationMs: 0, error: `Unknown job: ${jobKey}` };
  }

  const stateRows = await db.select().from(cronJobState).where(eq(cronJobState.jobKey, jobKey));
  const state = stateRows[0];
  if (state?.isPaused) {
    return { status: 'skipped', durationMs: 0, error: 'Job is paused' };
  }

  const locked = await acquireJobLock(jobKey);
  if (!locked) {
    await db.insert(cronRuns).values({
      jobKey,
      runSource: source,
      status: 'skipped',
      durationMs: 0,
      meta: { reason: 'lock_not_acquired' },
    });
    return { status: 'skipped', durationMs: 0, error: 'Could not acquire lock (another instance running)' };
  }

  const [runRow] = await db.insert(cronRuns).values({
    jobKey,
    runSource: source,
    status: 'running',
    locked: true,
    meta: { instanceId: INSTANCE_ID },
  }).returning();

  const startTime = Date.now();

  try {
    const result = await Promise.race([
      def.handler(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Job timed out after ${def.timeoutMs}ms`)), def.timeoutMs)
      ),
    ]);

    const durationMs = Date.now() - startTime;
    const status = result.warning ? 'warning' : 'success';

    await db.update(cronRuns).set({
      status,
      finishedAt: new Date(),
      durationMs,
      locked: false,
      batchCount: result.batchCount ?? 0,
      rowsAffected: result.rowsAffected,
      meta: result.meta ?? {},
      error: result.warning ?? null,
    }).where(eq(cronRuns.id, runRow.id));

    await upsertJobState(jobKey, {
      lastSuccessAt: new Date(),
      failureCount: 0,
      lastMeta: result.meta ?? {},
    });

    return { status, durationMs, result };
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    const errorMsg = err?.message || String(err);

    await db.update(cronRuns).set({
      status: 'failed',
      finishedAt: new Date(),
      durationMs,
      locked: false,
      error: errorMsg,
    }).where(eq(cronRuns.id, runRow.id));

    const newFailureCount = (state?.failureCount ?? 0) + 1;
    await upsertJobState(jobKey, {
      lastFailureAt: new Date(),
      failureCount: newFailureCount,
    });

    const severity = newFailureCount >= FAILURE_THRESHOLD ? 'critical' : 'warn';
    await db.insert(systemHealthSnapshots).values({
      severity,
      subsystem: def.subsystem,
      summary: `Job '${jobKey}' failed (attempt #${newFailureCount}): ${errorMsg.slice(0, 500)}`,
      metrics: { jobKey, failureCount: newFailureCount, durationMs },
    });

    return { status: 'failed', durationMs, error: errorMsg };
  } finally {
    await releaseJobLock(jobKey).catch((err) => { console.error(`[CronOps] Failed to release lock for job '${jobKey}':`, err); });
  }
}

async function upsertJobState(jobKey: string, updates: Partial<{
  lastSuccessAt: Date;
  lastFailureAt: Date;
  failureCount: number;
  lastCursor: Record<string, unknown>;
  lastMeta: Record<string, unknown>;
}>): Promise<void> {
  const existing = await db.select().from(cronJobState).where(eq(cronJobState.jobKey, jobKey));
  if (existing.length === 0) {
    await db.insert(cronJobState).values({
      jobKey,
      isPaused: false,
      failureCount: updates.failureCount ?? 0,
      lastSuccessAt: updates.lastSuccessAt ?? null,
      lastFailureAt: updates.lastFailureAt ?? null,
      lastCursor: updates.lastCursor ?? {},
      lastMeta: updates.lastMeta ?? {},
    });
  } else {
    await db.update(cronJobState).set({
      ...updates,
      updatedAt: new Date(),
    }).where(eq(cronJobState.jobKey, jobKey));
  }
}
