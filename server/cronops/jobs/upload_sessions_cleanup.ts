import { registerJob, type JobResult } from '../registry';
import { db } from '../../db';
import { uploadSessions } from '@shared/schema';
import { sql, and, inArray } from 'drizzle-orm';
import { cleanupChunksDir } from '../../uploads';

registerJob({
  jobKey: 'upload_sessions_cleanup',
  description: 'Clean up abandoned chunked upload sessions older than 24 hours',
  cronExpression: '0 */4 * * *',
  timeoutMs: 2 * 60 * 1000,
  priority: 'P2',
  subsystem: 'media',
  handler: async (): Promise<JobResult> => {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const stale = await db.select({
      id: uploadSessions.id,
      uploadId: uploadSessions.uploadId,
      chunksDir: uploadSessions.chunksDir,
      status: uploadSessions.status,
    })
    .from(uploadSessions)
    .where(
      and(
        sql`${uploadSessions.createdAt} < ${cutoff}`,
        inArray(uploadSessions.status, ['pending', 'uploading', 'merging'])
      )
    )
    .limit(100);

    if (stale.length === 0) {
      return { rowsAffected: 0, meta: { message: 'No stale upload sessions found' } };
    }

    let cleaned = 0;
    for (const session of stale) {
      try {
        cleanupChunksDir(session.chunksDir);
        cleaned++;
      } catch (err) {
        console.error(`[CronOps] Failed to clean chunks for upload ${session.uploadId}:`, err);
      }
    }

    const staleIds = stale.map(s => s.id);
    await db.update(uploadSessions)
      .set({ status: 'expired', updatedAt: new Date() })
      .where(inArray(uploadSessions.id, staleIds));

    const oldCompleted = await db.delete(uploadSessions)
      .where(
        and(
          sql`${uploadSessions.createdAt} < ${new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)}`,
          inArray(uploadSessions.status, ['completed', 'failed', 'expired'])
        )
      );

    return {
      rowsAffected: stale.length,
      meta: {
        staleSessions: stale.length,
        chunksDirsCleaned: cleaned,
        message: `Expired ${stale.length} stale upload sessions, cleaned ${cleaned} chunk directories`,
      },
    };
  },
});
