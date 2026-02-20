import { registerJob } from '../registry';

registerJob({
  jobKey: 'index_hint_report',
  description: 'Generate report on missing or unused database indexes',
  cronExpression: '0 7 * * 0',
  timeoutMs: 120000,
  priority: 'P2',
  subsystem: 'integrity',
  handler: async () => ({ rowsAffected: 0, meta: { stub: true } }),
});
