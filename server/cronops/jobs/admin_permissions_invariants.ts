import { registerJob } from '../registry';
import { pool } from '../../db';
import { recordAnomaly } from '../report';

registerJob({
  jobKey: 'admin_permissions_invariants',
  description: 'Verify admin users exist in the system',
  cronExpression: '*/10 * * * *',
  timeoutMs: 30000,
  priority: 'P0',
  subsystem: 'admin',
  handler: async () => {
    try {
      const result = await pool.query(
        `SELECT count(*)::int AS admin_count FROM users WHERE is_admin = true`
      );
      const adminCount = result.rows[0]?.admin_count ?? 0;

      if (adminCount === 0) {
        await recordAnomaly('critical', 'no_admin_users', 'users', null, {
          message: 'No admin users found in the system',
        });
      }

      return { rowsAffected: adminCount, meta: { admin_count: adminCount } };
    } catch (err: any) {
      return { rowsAffected: 0, meta: { error: err.message } };
    }
  },
});
