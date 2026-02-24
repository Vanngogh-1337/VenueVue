import { db, INSTANCE_ID } from './db';
import { backgroundJobs } from '@shared/schema';
import { eq, and, lte, sql, asc } from 'drizzle-orm';

type JobHandler = (payload: any) => Promise<any>;

const handlers = new Map<string, JobHandler>();
let pollInterval: ReturnType<typeof setInterval> | null = null;
let _running = false;
const POLL_MS = 3000;
const MAX_CONCURRENT = 4;
let activeCount = 0;

export function registerJobHandler(queue: string, handler: JobHandler) {
  handlers.set(queue, handler);
}

export async function enqueueJob(
  queue: string,
  payload: Record<string, any>,
  options?: { priority?: number; maxAttempts?: number; delayMs?: number }
) {
  const nextRunAt = options?.delayMs
    ? new Date(Date.now() + options.delayMs)
    : new Date();

  const [job] = await db.insert(backgroundJobs).values({
    queue,
    payload,
    priority: options?.priority ?? 50,
    maxAttempts: options?.maxAttempts ?? 3,
    nextRunAt,
  }).returning({ id: backgroundJobs.id });

  return job.id;
}

async function claimJob() {
  const now = new Date();
  const result = await db
    .execute(sql`
      UPDATE background_jobs
      SET status = 'processing', started_at = NOW(), attempts = attempts + 1
      WHERE id = (
        SELECT id FROM background_jobs
        WHERE status = 'queued'
          AND next_run_at <= ${now}
        ORDER BY priority DESC, created_at ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *
    `);

  const rows = Array.isArray(result) ? result : (result as any).rows ?? [];
  return rows.length > 0 ? rows[0] : null;
}

async function processJob(job: any) {
  const handler = handlers.get(job.queue);
  if (!handler) {
    await db.update(backgroundJobs)
      .set({ status: 'failed', error: `No handler registered for queue: ${job.queue}`, finishedAt: new Date() })
      .where(eq(backgroundJobs.id, job.id));
    return;
  }

  try {
    const result = await Promise.race([
      handler(job.payload),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Job timeout (5min)')), 5 * 60 * 1000))
    ]);

    await db.update(backgroundJobs)
      .set({ status: 'completed', result: result ?? {}, finishedAt: new Date() })
      .where(eq(backgroundJobs.id, job.id));
  } catch (err: any) {
    const canRetry = job.attempts < job.max_attempts;
    const backoffMs = Math.min(1000 * Math.pow(2, job.attempts), 60000);

    await db.update(backgroundJobs)
      .set({
        status: canRetry ? 'queued' : 'failed',
        error: err.message || String(err),
        finishedAt: canRetry ? null : new Date(),
        nextRunAt: canRetry ? new Date(Date.now() + backoffMs) : undefined,
      })
      .where(eq(backgroundJobs.id, job.id));

    if (!canRetry) {
      console.error(`[JobQueue][${INSTANCE_ID}] Job ${job.id} (${job.queue}) permanently failed: ${err.message}`);
    }
  }
}

async function poll() {
  if (!_running) return;
  while (activeCount < MAX_CONCURRENT && _running) {
    const job = await claimJob();
    if (!job) break;

    activeCount++;
    processJob(job)
      .catch(err => console.error('[JobQueue] Unexpected process error:', err))
      .finally(() => { activeCount--; });
  }
}

export function startJobQueue() {
  if (_running) return;
  _running = true;
  pollInterval = setInterval(() => poll().catch(console.error), POLL_MS);
  console.log(`[JobQueue][${INSTANCE_ID}] Worker started (poll=${POLL_MS}ms, concurrency=${MAX_CONCURRENT})`);
}

export function stopJobQueue() {
  _running = false;
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
  console.log(`[JobQueue][${INSTANCE_ID}] Worker stopped`);
}

export async function getQueueStats() {
  const [stats] = await db.execute(sql`
    SELECT
      queue,
      COUNT(*) FILTER (WHERE status = 'queued') as queued,
      COUNT(*) FILTER (WHERE status = 'processing') as processing,
      COUNT(*) FILTER (WHERE status = 'completed') as completed,
      COUNT(*) FILTER (WHERE status = 'failed') as failed
    FROM background_jobs
    GROUP BY queue
  `);
  return stats;
}
