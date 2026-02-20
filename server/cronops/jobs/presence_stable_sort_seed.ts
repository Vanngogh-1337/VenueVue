import { registerJob } from '../registry';

registerJob({
  jobKey: 'presence_stable_sort_seed',
  description: 'Regenerate stable sort seeds for presence ordering (stub - needs sort seeds table)',
  cronExpression: '0 3 * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'presence',
  handler: async () => {
    return {
      rowsAffected: 0,
      meta: {
        stub: true,
        reason: 'Requires presence_sort_seeds table which does not exist yet',
      },
    };
  },
});
