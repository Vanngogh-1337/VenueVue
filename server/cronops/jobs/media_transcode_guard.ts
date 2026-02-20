import { registerJob } from '../registry';

registerJob({
  jobKey: 'media_transcode_guard',
  description: 'Monitor and guard stuck media transcode jobs',
  cronExpression: '0 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'media',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
