import { pool } from '../db';

export async function acquireJobLock(jobKey: string): Promise<boolean> {
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT pg_try_advisory_lock(hashtext($1)) AS acquired`,
      [jobKey]
    );
    return result.rows[0]?.acquired === true;
  } finally {
    client.release();
  }
}

export async function releaseJobLock(jobKey: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(
      `SELECT pg_advisory_unlock(hashtext($1))`,
      [jobKey]
    );
  } finally {
    client.release();
  }
}
