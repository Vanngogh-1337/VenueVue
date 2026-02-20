import { registerJob } from '../registry';

registerJob({
  jobKey: 'admin_dashboard_metrics',
  description: 'Pre-compute admin dashboard metrics for faster loading',
  cronExpression: '*/15 * * * *',
  timeoutMs: 30000,
  priority: 'P2',
  subsystem: 'admin',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
