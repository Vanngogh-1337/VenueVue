import { registerJob } from '../registry';

registerJob({
  jobKey: 'audit_log_rotation',
  description: 'Rotate and archive old audit log entries',
  cronExpression: '0 3 * * *',
  timeoutMs: 120000,
  priority: 'P1',
  subsystem: 'admin',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
