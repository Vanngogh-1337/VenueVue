import { registerJob } from '../registry';
import { getPresenceClient } from '../../supabasePresence';

registerJob({
  jobKey: 'presence_janitor',
  description: 'Delete stale presence_sessions rows older than 10 minutes',
  cronExpression: '*/5 * * * *',
  timeoutMs: 30000,
  priority: 'P1',
  subsystem: 'presence',
  handler: async () => {
    const client = getPresenceClient();
    if (!client) return { rowsAffected: 0, meta: { skipped: true, reason: 'No Supabase client' } };

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data, error } = await client
      .from('presence_sessions')
      .delete()
      .lt('updated_at', tenMinutesAgo)
      .select('user_id');

    if (error) {
      console.error('[PresenceJanitor] Error:', error.message);
      return { rowsAffected: 0, meta: { error: error.message } };
    }

    const cleaned = data?.length ?? 0;
    if (cleaned > 0) {
      console.log(`[PresenceJanitor] Cleaned ${cleaned} stale rows`);
    }
    return { rowsAffected: cleaned };
  },
});
