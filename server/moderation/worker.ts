import { db } from '../db';
import { eq, and, sql, asc, lte } from 'drizzle-orm';
import { moderationJobs, stories, userMedia, venueMedia, textRecords, userStrikes, moderationActionsV2 } from '@shared/schema';
import { getProvider } from './index';
import { makeDecision } from './decision';
import type { ModerationResult } from './types';
import { SupabaseStorageProvider } from '../mediaStorage';

function resolveMediaUrl(url: string): string {
  if (url.startsWith('/uploads/')) {
    return `http://localhost:5000${url}`;
  }
  return url;
}

const CONCURRENCY = 2;
const POLL_INTERVAL_MS = 5000;
const MAX_ATTEMPTS = 3;
const BACKOFF_BASE_MS = 2000;

let isRunning = false;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let activeJobs = 0;

export function startModerationWorker(): void {
  if (isRunning) {
    console.log('[Moderation:Worker] Already running');
    return;
  }
  isRunning = true;
  console.log('[Moderation:Worker] Started (concurrency=%d, poll=%dms)', CONCURRENCY, POLL_INTERVAL_MS);
  poll();
}

export function stopModerationWorker(): void {
  isRunning = false;
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  console.log('[Moderation:Worker] Stopped');
}

function schedulePoll(): void {
  if (!isRunning) return;
  pollTimer = setTimeout(poll, POLL_INTERVAL_MS);
}

async function poll(): Promise<void> {
  if (!isRunning) return;

  try {
    const slotsAvailable = CONCURRENCY - activeJobs;
    if (slotsAvailable <= 0) {
      schedulePoll();
      return;
    }

    const jobs = await db.select()
      .from(moderationJobs)
      .where(and(
        eq(moderationJobs.status, 'queued'),
        lte(moderationJobs.nextRunAt, new Date()),
      ))
      .orderBy(asc(moderationJobs.priority), asc(moderationJobs.createdAt))
      .limit(slotsAvailable);

    if (jobs.length > 0) {
      console.log('[Moderation:Worker] Processing %d job(s)', jobs.length);
    }

    for (const job of jobs) {
      activeJobs++;
      processJob(job).catch(err => {
        console.error('[Moderation:Worker] Unhandled job error:', err);
      }).finally(() => {
        activeJobs--;
      });
    }
  } catch (err) {
    console.error('[Moderation:Worker] Poll error:', err);
  }

  schedulePoll();
}

async function processJob(job: typeof moderationJobs.$inferSelect): Promise<void> {
  const jobId = job.id;

  try {
    await db.update(moderationJobs)
      .set({ status: 'processing', startedAt: new Date(), attempts: (job.attempts || 0) + 1 })
      .where(eq(moderationJobs.id, jobId));

    const provider = getProvider();
    let result: ModerationResult;

    if (job.targetType === 'story') {
      result = await processStory(job, provider);
    } else if (job.targetType === 'user_media') {
      result = await processUserMedia(job, provider);
    } else if (job.targetType === 'venue_media') {
      result = await processVenueMedia(job, provider);
    } else if (job.targetType === 'text') {
      result = await processTextRecord(job, provider);
    } else {
      throw new Error(`Unknown target type: ${job.targetType}`);
    }

    const ownerInfo = await getOwnerInfo(job.targetType, job.targetId);

    const existingStrikes = await db.select()
      .from(userStrikes)
      .where(eq(userStrikes.userId, ownerInfo.userId))
      .limit(1);
    const priorStrikePoints = existingStrikes.length > 0 ? existingStrikes[0].strikePoints : 0;

    const decision = makeDecision({
      scores: result.scores,
      confidence: result.confidence,
      ownerAgeGroup: ownerInfo.isMinor ? 'minor' : 'adult',
      priorStrikes: priorStrikePoints,
    });

    await applyDecision(job.targetType, job.targetId, decision, result, provider.name, ownerInfo.userId);

    await db.update(moderationJobs)
      .set({ status: 'done', finishedAt: new Date(), provider: provider.name })
      .where(eq(moderationJobs.id, jobId));

    console.log('[Moderation:Worker] Job %d done: %s/%s => %s', jobId, job.targetType, job.targetId, decision.state);
  } catch (err: any) {
    console.error('[Moderation:Worker] Job %d failed:', jobId, err.message);

    const attempts = (job.attempts || 0) + 1;

    if (attempts >= MAX_ATTEMPTS) {
      await db.update(moderationJobs)
        .set({ status: 'error', error: err.message, finishedAt: new Date() })
        .where(eq(moderationJobs.id, jobId));

      try {
        await setTargetState(job.targetType, job.targetId, 'review', {}, [], ['max_retries_exceeded'], 0, 'error_fallback');
      } catch (fallbackErr) {
        console.error('[ModerationWorker] Failed to set error fallback state:', fallbackErr);
      }
    } else {
      const nextRunAt = new Date(Date.now() + BACKOFF_BASE_MS * Math.pow(2, attempts - 1));
      await db.update(moderationJobs)
        .set({ status: 'queued', error: err.message, nextRunAt })
        .where(eq(moderationJobs.id, jobId));
    }
  }
}

async function processStory(job: typeof moderationJobs.$inferSelect, provider: any): Promise<ModerationResult> {
  const [story] = await db.select().from(stories).where(eq(stories.id, parseInt(job.targetId))).limit(1);
  if (!story) throw new Error(`Story not found: ${job.targetId}`);

  if (story.mediaType === 'video' || story.mediaType === 'image') {
    const url = story.imageUrl;
    let signedUrl = url;
    if (url.includes('supabase.co') || url.includes('/storage/v1/')) {
      try {
        const storageProvider = new SupabaseStorageProvider();
        const objectPath = extractObjectPath(url);
        if (objectPath) {
          signedUrl = await storageProvider.getSignedUrl(objectPath, 120);
        }
      } catch (err) {
        console.error('[ModerationWorker] Story signed URL failed:', err);
      }
    } else {
      signedUrl = resolveMediaUrl(signedUrl);
    }

    const imageResult = await provider.moderateImage({ url: signedUrl, mime: story.mediaType === 'video' ? 'video/mp4' : 'image/jpeg' });

    if (story.caption) {
      const textResult = await provider.moderateText({ text: story.caption, context: 'story_caption' });
      return mergeResults(imageResult, textResult);
    }
    return imageResult;
  }

  if (story.caption) {
    return provider.moderateText({ text: story.caption, context: 'story_caption' });
  }

  return { scores: {} as any, labels: ['no_content'], confidence: 1.0 };
}

async function processUserMedia(job: typeof moderationJobs.$inferSelect, provider: any): Promise<ModerationResult> {
  const [media] = await db.select().from(userMedia).where(eq(userMedia.id, parseInt(job.targetId))).limit(1);
  if (!media) throw new Error(`User media not found: ${job.targetId}`);

  let scanUrl = media.url;
  if (scanUrl.includes('supabase.co') || scanUrl.includes('/storage/v1/')) {
    try {
      const storageProvider = new SupabaseStorageProvider();
      const objectPath = extractObjectPath(scanUrl);
      if (objectPath) {
        scanUrl = await storageProvider.getSignedUrl(objectPath, 120);
      }
    } catch (err) {
      console.error('[ModerationWorker] User media signed URL failed:', err);
    }
  } else {
    scanUrl = resolveMediaUrl(scanUrl);
  }

  return provider.moderateImage({ url: scanUrl, mime: media.type === 'video' ? 'video/mp4' : 'image/jpeg' });
}

async function processVenueMedia(job: typeof moderationJobs.$inferSelect, provider: any): Promise<ModerationResult> {
  const [media] = await db.select().from(venueMedia).where(eq(venueMedia.id, parseInt(job.targetId))).limit(1);
  if (!media) throw new Error(`Venue media not found: ${job.targetId}`);

  let scanUrl = media.url;
  if (scanUrl.includes('supabase.co') || scanUrl.includes('/storage/v1/')) {
    try {
      const storageProvider = new SupabaseStorageProvider();
      const objectPath = extractObjectPath(scanUrl);
      if (objectPath) {
        scanUrl = await storageProvider.getSignedUrl(objectPath, 120);
      }
    } catch (err) {
      console.error('[ModerationWorker] Venue media signed URL failed:', err);
    }
  } else {
    scanUrl = resolveMediaUrl(scanUrl);
  }

  return provider.moderateImage({ url: scanUrl, mime: 'image/jpeg' });
}

async function processTextRecord(job: typeof moderationJobs.$inferSelect, provider: any): Promise<ModerationResult> {
  const [record] = await db.select().from(textRecords).where(eq(textRecords.id, parseInt(job.targetId))).limit(1);
  if (!record) throw new Error(`Text record not found: ${job.targetId}`);

  return provider.moderateText({ text: record.content, context: record.context });
}

function mergeResults(a: ModerationResult, b: ModerationResult): ModerationResult {
  const scores = { ...a.scores };
  for (const [key, val] of Object.entries(b.scores)) {
    scores[key] = Math.max(scores[key] || 0, val);
  }
  const labels = Array.from(new Set([...a.labels, ...b.labels]));
  return { scores, labels, confidence: Math.max(a.confidence, b.confidence) };
}

async function getOwnerInfo(targetType: string, targetId: string): Promise<{ userId: number; isMinor: boolean }> {
  let userId = 0;

  if (targetType === 'story') {
    const [story] = await db.select({ userId: stories.userId }).from(stories).where(eq(stories.id, parseInt(targetId))).limit(1);
    userId = story?.userId || 0;
  } else if (targetType === 'user_media') {
    const [media] = await db.select({ userId: userMedia.userId }).from(userMedia).where(eq(userMedia.id, parseInt(targetId))).limit(1);
    userId = media?.userId || 0;
  } else if (targetType === 'venue_media') {
    const [media] = await db.select({ userId: venueMedia.createdByUserId }).from(venueMedia).where(eq(venueMedia.id, parseInt(targetId))).limit(1);
    userId = media?.userId || 0;
  } else if (targetType === 'text') {
    const [record] = await db.select({ userId: textRecords.ownerUserId }).from(textRecords).where(eq(textRecords.id, parseInt(targetId))).limit(1);
    userId = record?.userId || 0;
  }

  let isMinor = false;
  if (userId > 0) {
    try {
      const { users } = await import('@shared/schema');
      const [user] = await db.select({ age: users.age }).from(users).where(eq(users.id, userId)).limit(1);
      if (user?.age != null && user.age < 18) {
        isMinor = true;
      }
    } catch (err) {
      console.error('[ModerationWorker] Minor check failed for userId:', userId, err);
    }
  }

  return { userId, isMinor };
}

async function applyDecision(
  targetType: string,
  targetId: string,
  decision: ReturnType<typeof makeDecision>,
  result: ModerationResult,
  providerName: string,
  userId: number
): Promise<void> {
  await setTargetState(
    targetType,
    targetId,
    decision.state,
    result.scores,
    decision.labels,
    decision.reasons,
    result.confidence,
    providerName
  );

  if (decision.strikePoints > 0 && userId > 0) {
    const existing = await db.select().from(userStrikes).where(eq(userStrikes.userId, userId)).limit(1);

    if (existing.length > 0) {
      const newPoints = existing[0].strikePoints + decision.strikePoints;
      let accountState = existing[0].accountState;
      if (decision.accountAction === 'locked') accountState = 'locked';
      else if (decision.accountAction === 'limited' && accountState !== 'locked') accountState = 'limited';
      else if (newPoints >= 100) accountState = 'locked';
      else if (newPoints >= 50 && accountState === 'ok') accountState = 'limited';

      await db.update(userStrikes)
        .set({
          strikePoints: newPoints,
          lastStrikeAt: new Date(),
          lastStrikeReason: decision.reasons[0] || 'automated_moderation',
          accountState,
        })
        .where(eq(userStrikes.userId, userId));
    } else {
      let accountState: string = 'ok';
      if (decision.accountAction === 'locked') accountState = 'locked';
      else if (decision.accountAction === 'limited') accountState = 'limited';
      else if (decision.strikePoints >= 100) accountState = 'locked';

      await db.insert(userStrikes).values({
        userId,
        strikePoints: decision.strikePoints,
        lastStrikeAt: new Date(),
        lastStrikeReason: decision.reasons[0] || 'automated_moderation',
        accountState,
      });
    }
  }

  await db.insert(moderationActionsV2).values({
    actorType: 'system',
    actorId: null,
    action: decision.state === 'blocked' ? 'auto_block' : decision.state === 'review' ? 'auto_review' : 'auto_allow',
    targetType,
    targetId,
    before: null,
    after: { state: decision.state, scores: result.scores, labels: decision.labels },
    reason: decision.reasons.join('; '),
  });
}

async function setTargetState(
  targetType: string,
  targetId: string,
  state: string,
  scores: Record<string, number>,
  labels: string[],
  reasons: string[],
  confidence: number,
  providerName: string
): Promise<void> {
  const update: Record<string, any> = {
    moderationState: state,
    moderationScores: scores,
    moderationLabels: labels,
    moderationReasons: reasons,
    moderationConfidence: confidence,
    moderationProvider: providerName,
    moderationUpdatedAt: new Date(),
  };

  if (state === 'blocked' || state === 'review') {
    update.flaggedCount = sql`flagged_count + 1`;
  }

  const id = parseInt(targetId);

  if (targetType === 'story') {
    await db.update(stories).set(update).where(eq(stories.id, id));
  } else if (targetType === 'user_media') {
    await db.update(userMedia).set(update).where(eq(userMedia.id, id));
  } else if (targetType === 'venue_media') {
    await db.update(venueMedia).set(update).where(eq(venueMedia.id, id));
  } else if (targetType === 'text') {
    await db.update(textRecords).set({
      moderationState: state,
      moderationScores: scores,
      moderationLabels: labels,
      moderationReasons: reasons,
      moderationConfidence: confidence,
      moderationProvider: providerName,
      updatedAt: new Date(),
    }).where(eq(textRecords.id, id));
  }
}

function extractObjectPath(url: string): string | null {
  // Handle Supabase public URLs: .../object/public/BUCKET/path/to/file
  const publicMatch = url.match(/\/object\/public\/[^/]+\/(.+)$/);
  if (publicMatch) return publicMatch[1];
  
  // Handle Supabase signed URLs: .../object/sign/BUCKET/path/to/file
  const signMatch = url.match(/\/object\/sign\/[^/]+\/(.+?)(\?|$)/);
  if (signMatch) return signMatch[1];
  
  // Handle just storage paths
  const storageMatch = url.match(/\/storage\/v1\/object\/(?:public|sign)\/[^/]+\/(.+?)(\?|$)/);
  if (storageMatch) return storageMatch[1];
  
  return null;
}
