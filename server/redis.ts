import { Redis } from '@upstash/redis';

let redis: Redis | null = null;
let _initialized = false;

export function initRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/^["']+|["']+$/g, '').trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.replace(/^["']+|["']+$/g, '').trim();
  
  if (!url || !token) {
    console.log('[Redis] Upstash credentials not configured, Redis disabled. Using in-memory fallback.');
    return;
  }

  try {
    redis = new Redis({ url, token });
    _initialized = true;
    console.log('[Redis] Upstash Redis connected');
  } catch (err) {
    console.error('[Redis] Failed to initialize:', err);
  }
}

export function isRedisEnabled(): boolean {
  return _initialized && redis !== null;
}

export function getRedis(): Redis | null {
  return redis;
}

export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; remaining: number; resetIn: number }> {
  if (!redis) {
    return { allowed: true, remaining: limit, resetIn: 0 };
  }
  
  const windowKey = `rl:${key}`;
  
  try {
    const pipeline = redis.pipeline();
    pipeline.incr(windowKey);
    pipeline.ttl(windowKey);
    const results = await pipeline.exec();
    
    const count = results[0] as number;
    const ttl = results[1] as number;
    
    if (count === 1 || ttl === -1) {
      await redis.expire(windowKey, windowSeconds);
    }
    
    const allowed = count <= limit;
    const remaining = Math.max(0, limit - count);
    const resetIn = ttl > 0 ? ttl : windowSeconds;
    
    return { allowed, remaining, resetIn };
  } catch (err) {
    console.error('[Redis] Rate limit check failed, allowing request:', err);
    return { allowed: true, remaining: limit, resetIn: 0 };
  }
}

export async function setPresence(userId: number, data: { lat: number; lng: number; venueId?: number; status?: string }, ttlSeconds: number = 120): Promise<void> {
  if (!redis) return;
  try {
    await redis.setex(`presence:${userId}`, ttlSeconds, JSON.stringify(data));
  } catch (err) {
    console.error('[Redis] setPresence failed:', err);
  }
}

export async function getPresence(userId: number): Promise<any | null> {
  if (!redis) return null;
  try {
    const data = await redis.get(`presence:${userId}`);
    return data ? (typeof data === 'string' ? JSON.parse(data) : data) : null;
  } catch (err) {
    console.error('[Redis] getPresence failed:', err);
    return null;
  }
}

export async function deletePresence(userId: number): Promise<void> {
  if (!redis) return;
  try {
    await redis.del(`presence:${userId}`);
  } catch (err) {
    console.error('[Redis] deletePresence failed:', err);
  }
}

export async function cacheSet(key: string, value: any, ttlSeconds: number): Promise<void> {
  if (!redis) return;
  try {
    await redis.setex(key, ttlSeconds, JSON.stringify(value));
  } catch (err) {
    console.error('[Redis] cacheSet failed:', err);
  }
}

export async function cacheGet(key: string): Promise<any | null> {
  if (!redis) return null;
  try {
    const data = await redis.get(key);
    return data ? (typeof data === 'string' ? JSON.parse(data) : data) : null;
  } catch (err) {
    console.error('[Redis] cacheGet failed:', err);
    return null;
  }
}

export async function cacheDel(key: string): Promise<void> {
  if (!redis) return;
  try {
    await redis.del(key);
  } catch (err) {
    console.error('[Redis] cacheDel failed:', err);
  }
}
