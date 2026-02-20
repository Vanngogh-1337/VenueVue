import { registerJob } from '../registry';

registerJob({
  jobKey: 'social_graph_orphan_cleanup',
  description: 'Clean up orphaned social graph edges (stub)',
  cronExpression: '0 5 * * 0',
  timeoutMs: 120000,
  priority: 'P2',
  subsystem: 'social',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
