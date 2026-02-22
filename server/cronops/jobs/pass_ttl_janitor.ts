import { registerJob } from '../registry';

registerJob({
  jobKey: 'pass_ttl_janitor',
  description: 'Clean expired dating passes (userDatingPasses table not yet in schema)',
  cronExpression: '*/15 * * * *',
  timeoutMs: 15000,
  priority: 'P2',
  subsystem: 'presence',
  handler: async () => {
    console.log('[PassTTLJanitor] userDatingPasses table not in schema — skipping');
    return { rowsAffected: 0, meta: { skipped: true, reason: 'userDatingPasses table not in schema' } };
  },
});
