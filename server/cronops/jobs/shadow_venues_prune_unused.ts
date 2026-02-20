import { registerJob } from '../registry';

registerJob({
  jobKey: 'shadow_venues_prune_unused',
  description: 'Prune unused shadow venue entries with no activity',
  cronExpression: '0 4 * * 0',
  timeoutMs: 120000,
  priority: 'P2',
  subsystem: 'venues',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
