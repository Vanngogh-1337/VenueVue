import { registerJob } from '../registry';

registerJob({
  jobKey: 'shadow_venues_cache_refresh',
  description: 'Refresh shadow venues cache for faster lookups',
  cronExpression: '0 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'venues',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
