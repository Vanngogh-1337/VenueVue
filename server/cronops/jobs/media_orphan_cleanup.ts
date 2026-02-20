import { registerJob } from '../registry';

registerJob({
  jobKey: 'media_orphan_cleanup',
  description: 'Clean up orphaned media files not linked to any entity',
  cronExpression: '0 5 * * *',
  timeoutMs: 120000,
  priority: 'P1',
  subsystem: 'media',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
