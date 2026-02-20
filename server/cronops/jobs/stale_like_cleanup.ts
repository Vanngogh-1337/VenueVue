import { registerJob } from '../registry';

registerJob({
  jobKey: 'stale_like_cleanup',
  description: 'Clean up stale likes older than retention period (stub)',
  cronExpression: '0 3 * * 0',
  timeoutMs: 120000,
  priority: 'P1',
  subsystem: 'matching',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
