import { registerJob } from '../registry';

registerJob({
  jobKey: 'moderation_drift_watchdog',
  description: 'Watch for moderation policy drift over time',
  cronExpression: '0 6 * * *',
  timeoutMs: 60000,
  priority: 'P1',
  subsystem: 'moderation',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
