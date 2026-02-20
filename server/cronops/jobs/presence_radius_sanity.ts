import { registerJob } from '../registry';

registerJob({
  jobKey: 'presence_radius_sanity',
  description: 'Validate presence radius values are within acceptable bounds',
  cronExpression: '*/10 * * * *',
  timeoutMs: 15000,
  priority: 'P1',
  subsystem: 'presence',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
