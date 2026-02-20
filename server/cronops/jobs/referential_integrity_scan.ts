import { registerJob } from '../registry';

registerJob({
  jobKey: 'referential_integrity_scan',
  description: 'Scan for broken foreign key references across tables',
  cronExpression: '0 6 * * *',
  timeoutMs: 120000,
  priority: 'P1',
  subsystem: 'integrity',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
