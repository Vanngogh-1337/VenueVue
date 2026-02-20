import { registerJob } from '../registry';

registerJob({
  jobKey: 'revenue_rollups',
  description: 'Aggregate revenue data into rollup tables',
  cronExpression: '0 * * * *',
  timeoutMs: 60000,
  priority: 'P1',
  subsystem: 'store',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
