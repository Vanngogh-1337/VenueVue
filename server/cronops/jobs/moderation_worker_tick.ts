import { registerJob } from '../registry';
import { pool } from '../../db';
import { writeHealthSnapshot } from '../report';

registerJob({
  jobKey: 'moderation_worker_tick',
  description: 'Check moderation_jobs table for pending jobs and report health status',
  cronExpression: '*/1 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'moderation',
  handler: async () => {
    try {
      const pendingResult = await pool.query(
        `SELECT count(*)::int AS cnt FROM moderation_jobs WHERE status = 'pending'`
      );
      const totalResult = await pool.query(
        `SELECT count(*)::int AS cnt FROM moderation_jobs`
      );

      const jobsPending = pendingResult.rows[0]?.cnt ?? 0;
      const jobsTotal = totalResult.rows[0]?.cnt ?? 0;

      if (jobsPending > 100) {
        await writeHealthSnapshot('warn', 'moderation', `Moderation queue backlog: ${jobsPending} pending jobs`, {
          jobs_pending: jobsPending,
          jobs_total: jobsTotal,
        });
      }

      return { rowsAffected: jobsPending, meta: { jobs_pending: jobsPending, jobs_total: jobsTotal } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
