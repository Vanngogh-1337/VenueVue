/**
 * PlacesCache - In-memory caching system for Google Places data
 * Provides TTL-based cache with automatic expiration and throttling
 */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

class PlacesCache {
  private cache = new Map<string, CacheEntry<any>>();
  private defaultTTL = 24 * 60 * 60 * 1000; // 24 hours

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    
    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.data;
  }

  set<T>(key: string, data: T, ttl?: number): void {
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + (ttl || this.defaultTTL),
    });
  }

  has(key: string): boolean {
    return this.get(key) !== null;
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }

  /**
   * Remove all expired entries from cache
   * @returns Number of entries pruned
   */
  prune(): number {
    const now = Date.now();
    let pruned = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        pruned++;
      }
    }
    
    return pruned;
  }
}

export const placesCache = new PlacesCache();

// Throttling mechanism to prevent API rate limiting
const THROTTLE_MS = 200;
let lastRequestTime = 0;

/**
 * Execute a function with throttling to prevent rate limit issues
 * @param fn Async function to execute
 * @returns Promise resolving to function result
 */
export async function throttledFetch<T>(fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  
  if (elapsed < THROTTLE_MS) {
    await new Promise(resolve => setTimeout(resolve, THROTTLE_MS - elapsed));
  }
  
  lastRequestTime = Date.now();
  return fn();
}

/**
 * Get cached value or fetch it if not in cache
 * @param key Cache key
 * @param fetchFn Function to fetch data if not cached
 * @param ttl Time to live in milliseconds (defaults to 24 hours)
 * @returns Promise resolving to cached or fetched data
 */
export function getCachedOrFetch<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl?: number
): Promise<T> {
  const cached = placesCache.get<T>(key);
  if (cached) {
    return Promise.resolve(cached);
  }

  return throttledFetch(async () => {
    const data = await fetchFn();
    placesCache.set(key, data, ttl);
    return data;
  });
}
