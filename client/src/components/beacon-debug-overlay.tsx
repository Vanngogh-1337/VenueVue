import { useState, useEffect } from 'react';
import { useBeaconStore } from '@/lib/beaconStore';
import { getDebugParams, featureFlags } from '@/lib/featureFlags';
import { useQuery } from '@tanstack/react-query';
import { getBeaconMatches, getMatchThreads } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { PresenceDebugOverlay } from './presence-debug-overlay';
import { getMediaStatus } from '@/lib/mediaService';

export function BeaconDebugOverlay() {
  const debug = getDebugParams();
  const store = useBeaconStore();
  const { user } = useAuth();
  
  // Fetch match engine data when flag is enabled
  const { data: matchesData, isLoading: matchesLoading } = useQuery({
    queryKey: ['/api/beacon/matches'],
    queryFn: getBeaconMatches,
    enabled: featureFlags.enableMatchEngineV1 && debug.uiAudit,
  });

  const { data: threadsData, isLoading: threadsLoading } = useQuery({
    queryKey: ['/api/match-threads'],
    queryFn: getMatchThreads,
    enabled: featureFlags.enableMatchEngineV1 && debug.uiAudit,
  });
  
  const [mediaStatus, setMediaStatus] = useState<{ available: boolean; provider?: string; tablesReady?: boolean } | null>(null);
  
  useEffect(() => {
    if (debug.uiAudit && featureFlags.enableMediaStackV1) {
      getMediaStatus().then(setMediaStatus);
    }
  }, [debug.uiAudit]);

  if (!debug.uiAudit) return null;
  
  const session = store.getSession();
  
  const matchCount = matchesData?.matches?.length ?? 0;
  const threadCount = threadsData?.threads?.length ?? 0;
  const lastMatch = matchesData?.matches?.[0];

  return (
    <>
    <PresenceDebugOverlay />
    <div 
      className="fixed bottom-20 right-4 z-[200] w-64 p-3 rounded-lg text-xs font-mono"
      style={{
        background: 'hsla(225, 20%, 10%, 0.9)',
        backdropFilter: 'blur(12px)',
        border: '1px solid hsla(187, 92%, 49%, 0.3)',
        color: 'hsla(187, 92%, 49%, 0.9)',
      }}
      data-testid="beaconDebug.overlay"
    >
      <div className="font-bold text-[11px] uppercase tracking-wider mb-2 flex items-center justify-between">
        <span>Beacon Debug</span>
        <span className={`w-2 h-2 rounded-full ${session.state === 'on' ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
      </div>
      <div className="space-y-1">
        <div>state: <span className="text-white">{session.state}</span></div>
        <div>mode: <span className="text-white">{session.mode}</span></div>
        <div>presence: <span className="text-white">{session.presence}</span></div>
        <div>radius: <span className="text-white">{session.radiusMeters}m</span></div>
        <div>boost: <span className="text-white">{session.boostActive ? 'YES' : 'no'}</span></div>
        <div>lat: <span className="text-white">{session.latitude?.toFixed(4) ?? 'null'}</span></div>
        <div>lng: <span className="text-white">{session.longitude?.toFixed(4) ?? 'null'}</span></div>
        <div>venue: <span className="text-white">{session.venueId ?? 'none'}</span></div>
        {session.mode === 'dating' && session.criteria && (
          <div>age: <span className="text-white">{session.criteria.ageMin}-{session.criteria.ageMax}</span></div>
        )}
        <div>syncing: <span className="text-white">{store.syncing ? 'YES' : 'no'}</span></div>
        {debug.seed !== null && (
          <div>seed: <span className="text-white">{debug.seed}</span></div>
        )}
      </div>
      
      {featureFlags.enableMatchEngineV1 && (
        <div className="mt-3 pt-3 border-t border-cyan-500/30">
          <div className="font-bold text-[11px] uppercase tracking-wider mb-2">Match Engine V1</div>
          <div className="space-y-1">
            <div>user: <span className="text-white">{user?.id ?? '-'}</span></div>
            <div>mode: <span className="text-white">{session.mode}</span></div>
            <div>matches: <span className="text-white">{matchesLoading ? '...' : matchCount}</span></div>
            <div>threads: <span className="text-white">{threadsLoading ? '...' : threadCount}</span></div>
            <div>gating: <span className="text-white">{threadCount > 0 ? 'active' : 'inactive'}</span></div>
            {lastMatch && (
              <div className="text-[10px] mt-1 text-cyan-400/80">
                <div>last: {new Date(lastMatch.matchedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {featureFlags.enableMediaStackV1 && (
        <div className="mt-3 pt-3 border-t border-cyan-500/30">
          <div className="font-bold text-[11px] uppercase tracking-wider mb-2">Media Stack V1</div>
          <div className="space-y-1">
            <div>flag: <span className="text-white">ON</span></div>
            <div>provider: <span className="text-white">{mediaStatus?.provider ?? '...'}</span></div>
            <div>available: <span className="text-white">{mediaStatus?.available ? 'YES' : 'NO'}</span></div>
            <div>tables: <span className="text-white">{mediaStatus?.tablesReady ? 'ready' : 'not ready'}</span></div>
            <div>freeze: <span className="text-white">{debug.freezeAnimations ? 'YES' : 'no'}</span></div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
