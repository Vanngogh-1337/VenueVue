import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const MAX_POOL_SIZE = parseInt(process.env.DB_POOL_MAX ?? "20", 10);
const IDLE_TIMEOUT_MS = parseInt(process.env.DB_IDLE_TIMEOUT ?? "30000", 10);
const CONNECTION_TIMEOUT_MS = parseInt(process.env.DB_CONNECTION_TIMEOUT ?? "10000", 10);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: MAX_POOL_SIZE,
  idleTimeoutMillis: IDLE_TIMEOUT_MS,
  connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
  allowExitOnIdle: false,
});

pool.on('error', (err) => {
  console.error('[DB Pool] Unexpected error on idle client:', err.message);
});

let healthCheckInterval: ReturnType<typeof setInterval> | null = null;

export function startPoolHealthCheck(intervalMs = 60_000) {
  if (healthCheckInterval) return;
  healthCheckInterval = setInterval(async () => {
    try {
      const client = await pool.connect();
      try {
        await client.query('SELECT 1');
      } finally {
        client.release();
      }
    } catch (err: any) {
      console.error('[DB Pool] Health check failed:', err.message);
    }
  }, intervalMs);
  if (healthCheckInterval.unref) healthCheckInterval.unref();
}

export function stopPoolHealthCheck() {
  if (healthCheckInterval) {
    clearInterval(healthCheckInterval);
    healthCheckInterval = null;
  }
}

export function getPoolStats() {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
  };
}

export async function shutdownPool() {
  stopPoolHealthCheck();
  await pool.end();
}

startPoolHealthCheck();

export const db = drizzle({ client: pool, schema });
