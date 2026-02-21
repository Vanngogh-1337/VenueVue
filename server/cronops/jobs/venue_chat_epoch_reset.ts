import { registerJob } from '../registry';
import { db } from '../../db';
import { venues } from '@shared/schema';
import { sql, ne, isNotNull } from 'drizzle-orm';

registerJob({
  jobKey: 'venue_chat_epoch_reset',
  description: 'Resets chat epoch for venues at their configured local reset time (default 04:00)',
  cronExpression: '*/15 * * * *',
  timeoutMs: 30_000,
  priority: 'P2',
  subsystem: 'venue-chat',
  handler: async () => {
    const now = new Date();
    const allVenues = await db
      .select({
        id: venues.id,
        chatResetLocalTime: venues.chatResetLocalTime,
        chatTimezone: venues.chatTimezone,
        chatEpochStart: venues.chatEpochStart,
      })
      .from(venues);

    let resetCount = 0;

    for (const venue of allVenues) {
      try {
        const tz = venue.chatTimezone || 'UTC';
        const resetTime = venue.chatResetLocalTime || '04:00';
        const [resetHour, resetMinute] = resetTime.split(':').map(Number);

        const localNow = new Date(now.toLocaleString('en-US', { timeZone: tz }));
        const localHour = localNow.getHours();
        const localMinute = localNow.getMinutes();

        const isResetWindow = localHour === resetHour && localMinute >= resetMinute && localMinute < resetMinute + 15;

        if (!isResetWindow) continue;

        const lastEpoch = venue.chatEpochStart ? new Date(venue.chatEpochStart) : new Date(0);
        const hoursSinceLastReset = (now.getTime() - lastEpoch.getTime()) / (1000 * 60 * 60);

        if (hoursSinceLastReset < 12) continue;

        await db
          .update(venues)
          .set({ chatEpochStart: now })
          .where(sql`${venues.id} = ${venue.id}`);

        console.log(`[VenueChat] Auto-reset epoch for venue ${venue.id} at ${resetTime} ${tz}`);
        resetCount++;
      } catch (err) {
        console.warn(`[VenueChat] Failed to reset venue ${venue.id}:`, err);
      }
    }

    return {
      rowsAffected: resetCount,
      meta: { totalVenues: allVenues.length, resetCount },
    };
  },
});
