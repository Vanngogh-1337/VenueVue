import { registerJob } from '../registry';

registerJob({
  jobKey: 'follow_request_expire',
  description: 'Expire old pending follow requests (stub)',
  cronExpression: '0 2 * * *',
  timeoutMs: 60000,
  priority: 'P1',
  subsystem: 'social',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
