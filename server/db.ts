import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import crypto from "crypto";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

export const INSTANCE_ID = process.env.INSTANCE_ID || `inst-${crypto.randomBytes(4).toString('hex')}`;
export const INSTANCE_STARTED_AT = new Date().toISOString();

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const MAX_POOL_SIZE = parseInt(process.env.DB_POOL_MAX ?? "12", 10);
const READ_POOL_MAX = parseInt(process.env.DB_READ_POOL_MAX ?? "25", 10);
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

let readPoolHealthCheckInterval: ReturnType<typeof setInterval> | null = null;

export function startReadPoolHealthCheck(intervalMs = 60_000) {
  if (!hasReadReplica || readPoolHealthCheckInterval) return;
  readPoolHealthCheckInterval = setInterval(async () => {
    try {
      const client = await readPool.connect();
      try {
        await client.query('SELECT 1');
      } finally {
        client.release();
      }
    } catch (err: any) {
      console.error('[DB ReadPool] Health check failed:', err.message);
    }
  }, intervalMs);
  if (readPoolHealthCheckInterval.unref) readPoolHealthCheckInterval.unref();
}

export function stopReadPoolHealthCheck() {
  if (readPoolHealthCheckInterval) {
    clearInterval(readPoolHealthCheckInterval);
    readPoolHealthCheckInterval = null;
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
  stopReadPoolHealthCheck();
  await pool.end();
  await shutdownReadPool();
}

startPoolHealthCheck();

export const db = drizzle({ client: pool, schema });

const READ_URL = process.env.DATABASE_READ_URL;
const hasReadReplica = !!READ_URL;

const readPool = hasReadReplica
  ? new Pool({
      connectionString: READ_URL,
      max: READ_POOL_MAX,
      idleTimeoutMillis: IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      allowExitOnIdle: false,
    })
  : pool;

if (hasReadReplica) {
  console.log('[DB] Read replica pool configured via DATABASE_READ_URL');
  readPool.on('error', (err) => {
    console.error('[DB ReadPool] Unexpected error on idle client:', err.message);
  });
  startReadPoolHealthCheck();
}

export const dbRead = drizzle({ client: readPool, schema });

export function isReadReplicaConfigured(): boolean {
  return hasReadReplica;
}

export function getReadPoolStats() {
  if (!hasReadReplica) return getPoolStats();
  return {
    totalCount: readPool.totalCount,
    idleCount: readPool.idleCount,
    waitingCount: readPool.waitingCount,
  };
}

export async function shutdownReadPool() {
  if (hasReadReplica) {
    await readPool.end();
  }
}
