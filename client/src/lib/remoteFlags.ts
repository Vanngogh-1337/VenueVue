import { create } from 'zustand';
import { featureFlags } from './featureFlags';

interface RemoteFlagsState {
  flags: Record<string, boolean>;
  loaded: boolean;
  lastFetch: number;
  fetchFlags: () => Promise<void>;
  getFlag: (key: string) => boolean;
}

const CACHE_KEY = 'vv_remote_flags';
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes
const REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

function loadFromCache(): { flags: Record<string, boolean>; timestamp: number } | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.timestamp > CACHE_TTL) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveToCache(flags: Record<string, boolean>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ flags, timestamp: Date.now() }));
  } catch {}
}

const isDev = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || 
  (typeof import.meta !== 'undefined' && import.meta.env?.DEV));

export const useRemoteFlagsStore = create<RemoteFlagsState>((set, get) => ({
  flags: loadFromCache()?.flags || {},
  loaded: !!loadFromCache(),
  lastFetch: loadFromCache()?.timestamp || 0,
  
  fetchFlags: async () => {
    try {
      const res = await fetch('/api/remote-flags', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      if (data.success && data.flags) {
        set({ flags: data.flags, loaded: true, lastFetch: Date.now() });
        saveToCache(data.flags);
      }
    } catch (err) {
      console.warn('[RemoteFlags] Fetch failed, using cached/defaults');
      if (!get().loaded) {
        set({ loaded: true });
      }
    }
  },
  
  getFlag: (key: string) => {
    const state = get();
    if (key in state.flags) return state.flags[key];
    const PROD_DEFAULT_TRUE_FLAGS = new Set([
      'placeShadowVenuesEnabled',
      'harmonyBrokerV1',
      'datingSemanticsV1',
      'presenceGroupingV2',
    ]);
    if (!isDev && PROD_DEFAULT_TRUE_FLAGS.has(key)) return true;
    return isDev;
  },
}));

export function getRemoteFlag(key: string): boolean {
  return useRemoteFlagsStore.getState().getFlag(key);
}

export function useRemoteFlag(key: string): boolean {
  return useRemoteFlagsStore((s) => s.getFlag(key));
}

// Effective flag: local AND remote
export function useEffectivePlaceShadowVenues(): boolean {
  const remote = useRemoteFlag('placeShadowVenuesEnabled');
  return featureFlags.enablePlaceShadowVenues && remote;
}

export function getEffectivePlaceShadowVenues(): boolean {
  return featureFlags.enablePlaceShadowVenues && getRemoteFlag('placeShadowVenuesEnabled');
}
