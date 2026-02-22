import { registerJob } from '../registry';
import { getPresenceClient } from '../../supabasePresence';

registerJob({
  jobKey: 'anomaly_watchdog',
  description: 'Log anomalous presence rows with beacon on but mode null',
  cronExpression: '*/10 * * * *',
  timeoutMs: 15000,
  priority: 'P2',
  subsystem: 'presence',
  handler: async () => {
    const client = getPresenceClient();
    if (!client) return { rowsAffected: 0, meta: { skipped: true, reason: 'No Supabase client' } };

    const { data, error } = await client
      .from('presence_sessions')
      .select('user_id, beacon_on, mode, updated_at')
      .eq('beacon_on', true)
      .is('mode', null);

    if (error) {
      console.error('[AnomalyWatchdog] Error:', error.message);
      return { rowsAffected: 0, meta: { error: error.message } };
    }

    const count = data?.length ?? 0;
    if (count > 0) {
      console.warn(`[AnomalyWatchdog] ${count} rows with beacon_on=true but mode=null`);
    }
    return { rowsAffected: count, meta: { anomalous_rows: count } };
  },
});
