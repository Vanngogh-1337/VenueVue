import { useBeaconStore } from '@/lib/beaconStore';
import { getDebugParams } from '@/lib/featureFlags';
import { PresenceDebugOverlay } from './presence-debug-overlay';

export function BeaconDebugOverlay() {
  const debug = getDebugParams();
  const store = useBeaconStore();
  
  if (!debug.uiAudit) return null;
  
  const session = store.getSession();
  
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
    </div>
    </>
  );
}
