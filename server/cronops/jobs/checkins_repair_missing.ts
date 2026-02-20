import { registerJob } from '../registry';

registerJob({
  jobKey: 'checkins_repair_missing',
  description: 'Repair check-ins with missing venue references or orphaned state',
  cronExpression: '*/15 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'checkins',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
