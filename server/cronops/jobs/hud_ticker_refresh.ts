import { registerJob } from '../registry';

registerJob({
  jobKey: 'hud_ticker_refresh',
  description: 'Refresh HUD ticker data for real-time notification display (stub)',
  cronExpression: '*/1 * * * *',
  timeoutMs: 10000,
  priority: 'P1',
  subsystem: 'notifications',
  handler: async () => {
    return { rowsAffected: 0, meta: { stub: true } };
  },
});
