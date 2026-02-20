import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'shadow_venues_dedupe',
  description: 'Detect duplicate place_id entries in venue_entities and record anomalies',
  cronExpression: '*/10 * * * *',
  timeoutMs: 60000,
  priority: 'P0',
  subsystem: 'venues',
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT place_id, count(*) AS cnt
         FROM venue_entities
         WHERE place_id IS NOT NULL
         GROUP BY place_id
         HAVING count(*) > 1
         LIMIT 10`
      );

      let anomalyCount = 0;

      for (const row of result.rows) {
        await recordAnomaly(
          'warn',
          'duplicate_place_id',
          'venue_entities',
          null,
          {
            place_id: row.place_id,
            duplicate_count: parseInt(row.cnt, 10),
          }
        );
        anomalyCount++;
      }

      return {
        rowsAffected: anomalyCount,
        meta: {
          duplicates_found: result.rowCount ?? 0,
          anomalies_recorded: anomalyCount,
        },
      };
    } catch (err: any) {
      if (err?.message?.includes('does not exist')) {
        return { rowsAffected: 0, meta: { skipped: true, reason: 'venue_entities table does not exist' } };
      }
      throw err;
    }
  },
});
