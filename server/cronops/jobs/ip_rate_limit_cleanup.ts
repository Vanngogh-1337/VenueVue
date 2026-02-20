import { registerJob } from '../registry';

registerJob({
  jobKey: 'ip_rate_limit_cleanup',
  description: 'Clean up expired IP rate limit entries',
  cronExpression: '0 * * * *',
  timeoutMs: 15000,
  priority: 'P1',
  subsystem: 'security',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
