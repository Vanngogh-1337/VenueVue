import { useEffect, useState } from 'react';
import { featureFlags, getDebugParams, applyDebugModes } from '@/lib/featureFlags';
import { useRemoteFlagsStore, useEffectivePlaceShadowVenues } from '@/lib/remoteFlags';
import { usePlaceStore } from '@/lib/placeStore';
import { useGraphicsQualityStore } from '@/lib/graphicsQuality';
import { useBeaconStore } from '@/lib/beaconStore';
import { getPresenceDebugState, getPresenceAuditInfo } from '@/lib/presenceService';
import { tryAwardCheckInBadges, tryAwardWelcomeBadge, tryAwardWaveBadge, tryAwardDMBadge, tryAwardMatchBadge } from '@/badges/badgeService';

interface VVGlassCheck {
  glassCount: number;
  badgeNeonCount: number;
  navItemsEqual: boolean;
  glassOk: boolean;
  neonOk: boolean;
  navOk: boolean;
}

function runVVGlassChecks(): VVGlassCheck {
  const glassElements = document.querySelectorAll('.vv-glass, .vv-glass-v3');
  const badgeNeonElements = document.querySelectorAll('.vv-badge-neon, .vv-trending-badge');
  const navItems = document.querySelectorAll('[data-nav-item]');
  
  let navItemsEqual = true;
  if (navItems.length > 1) {
    const heights = Array.from(navItems)
      .map(el => el.getBoundingClientRect().height)
      .filter(h => h > 0);
    if (heights.length > 1) {
      navItemsEqual = heights.every(h => Math.abs(h - heights[0]) < 2);
    }
  }
  
  const glassOk = glassElements.length > 10;
  const neonOk = badgeNeonElements.length > 3;
  const navOk = navItemsEqual;
  
  if (process.env.NODE_ENV === 'development') {
    console.log(glassOk ? '✅ VV GLASS OK' : '❌ FAILED: VV GLASS (need >10 .vv-glass elements)', `Found: ${glassElements.length}`);
    console.log(neonOk ? '✅ VV NEON OK' : '❌ FAILED: VV NEON (need >3 .vv-badge-neon elements)', `Found: ${badgeNeonElements.length}`);
    console.log(navOk ? '✅ VV NAV OK' : '❌ FAILED: VV NAV (nav items not equal height)');
  }
  
  return {
    glassCount: glassElements.length,
    badgeNeonCount: badgeNeonElements.length,
    navItemsEqual,
    glassOk,
    neonOk,
    navOk
  };
}

export function UIAuditOverlay() {
  const [isVisible, setIsVisible] = useState(false);
  const [debugState, setDebugState] = useState({
    freezeAnimations: false,
    uiAudit: false,
  });
  const [glassCheck, setGlassCheck] = useState<VVGlassCheck | null>(null);

  const remoteFlagStore = useRemoteFlagsStore();
  const effectiveShadow = useEffectivePlaceShadowVenues();
  const placeStore = usePlaceStore();
  const gfxQuality = useGraphicsQualityStore();
  const beaconState = useBeaconStore();
  const [presenceDebug, setPresenceDebug] = useState(() => getPresenceDebugState());
  const [auditInfo, setAuditInfo] = useState(() => getPresenceAuditInfo());

  useEffect(() => {
    const params = getDebugParams();
    setDebugState(params);
    setIsVisible(params.uiAudit);
    applyDebugModes();

    if (params.uiAudit) {
      console.log('[BadgeCase] Path Map:', JSON.stringify({
        profileCardComponent: 'client/src/pages/profile.tsx',
        badgeStore: 'client/src/badges/badgeService.ts',
        badgeRegistry: 'client/src/badges/badgeRegistry.ts',
        featureFlags: 'client/src/lib/featureFlags.ts',
      }, null, 2));
    }
    
    const timer = setTimeout(() => {
      setGlassCheck(runVVGlassChecks());
    }, 1000);

    const presenceTimer = setInterval(() => {
      setPresenceDebug(getPresenceDebugState());
      setAuditInfo(getPresenceAuditInfo());
    }, 5000);
    
    return () => {
      clearTimeout(timer);
      clearInterval(presenceTimer);
    };
  }, []);

  if (!isVisible) return null;

  return (
    <div 
      className="fixed bottom-20 right-4 z-[9999] p-3 rounded-xl text-xs font-mono"
      style={{
        background: 'rgba(0, 0, 0, 0.85)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(45, 226, 230, 0.4)',
        boxShadow: '0 0 20px rgba(45, 226, 230, 0.2)',
        color: 'rgba(255, 255, 255, 0.9)',
        minWidth: '200px',
      }}
    >
      <div className="flex items-center gap-2 mb-2 pb-2 border-b border-white/10">
        <div 
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ background: '#2DE2E6' }}
        />
        <span className="font-semibold text-cyan-400">UI Audit Mode</span>
      </div>
      
      <div className="space-y-1.5">
        <div className="flex justify-between">
          <span className="text-white/60">enableGlassV2:</span>
          <span className={featureFlags.enableGlassV2 ? 'text-green-400' : 'text-red-400'}>
            {featureFlags.enableGlassV2 ? 'ON' : 'OFF'}
          </span>
        </div>
        
        <div className="flex justify-between">
          <span className="text-white/60">Glass Blur:</span>
          <span className="text-cyan-300">18px / 26px</span>
        </div>
        
        <div className="flex justify-between">
          <span className="text-white/60">Halo Cycle:</span>
          <span className="text-purple-300">12s</span>
        </div>
        
        <div className="flex justify-between">
          <span className="text-white/60">freezeAnimations:</span>
          <span className={debugState.freezeAnimations ? 'text-yellow-400' : 'text-white/40'}>
            {debugState.freezeAnimations ? 'PAUSED' : 'running'}
          </span>
        </div>
      </div>
      
      {glassCheck && (
        <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
          <div className="text-white/60 font-semibold text-[10px] mb-1">VV Glass Contract</div>
          <div className="flex justify-between">
            <span className="text-white/60">.vv-glass count:</span>
            <span className={glassCheck.glassOk ? 'text-green-400' : 'text-red-400'}>
              {glassCheck.glassCount} {glassCheck.glassOk ? '✓' : '✗'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">.vv-badge-neon:</span>
            <span className={glassCheck.neonOk ? 'text-green-400' : 'text-red-400'}>
              {glassCheck.badgeNeonCount} {glassCheck.neonOk ? '✓' : '✗'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">Nav heights equal:</span>
            <span className={glassCheck.navOk ? 'text-green-400' : 'text-red-400'}>
              {glassCheck.navOk ? 'YES ✓' : 'NO ✗'}
            </span>
          </div>
        </div>
      )}
      
      <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
        <div className="text-white/60 font-semibold text-[10px] mb-1">Graphics Quality</div>
        <div className="flex justify-between">
          <span className="text-white/60">graphicsQualityV1:</span>
          <span className={featureFlags.graphicsQualityV1 ? 'text-green-400' : 'text-red-400'}>
            {featureFlags.graphicsQualityV1 ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">current tier:</span>
          <span className="text-cyan-300 font-semibold">{gfxQuality.quality}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">blur:</span>
          <span className="text-cyan-300">{gfxQuality.tokens.blurRadius}px / {gfxQuality.tokens.blurRadiusStrong}px</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">halo opacity:</span>
          <span className="text-cyan-300">{gfxQuality.tokens.haloOpacity}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">chatReactionsV1:</span>
          <span className={featureFlags.chatReactionsV1 ? 'text-green-400' : 'text-red-400'}>
            {featureFlags.chatReactionsV1 ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
        <div className="text-white/60 font-semibold text-[10px] mb-1">Beacon / Presence</div>
        <div className="flex justify-between">
          <span className="text-white/60">userId:</span>
          <span className="text-cyan-300">{beaconState.userId || 'unknown'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">isBeaconing:</span>
          <span className={beaconState.enabled ? 'text-green-400' : 'text-red-400'}>
            {beaconState.enabled ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">beaconMode:</span>
          <span className="text-cyan-300">{beaconState.mode}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">presence:</span>
          <span className="text-cyan-300">{beaconState.presence}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">venueId:</span>
          <span className="text-cyan-300">{beaconState.venueId || 'none'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">placeId:</span>
          <span className="text-cyan-300 max-w-[120px] truncate">
            {beaconState.placeId ? beaconState.placeId.substring(0, 16) : 'none'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">lat/lng:</span>
          <span className="text-cyan-300 text-[10px]">
            {beaconState.latitude !== null && beaconState.longitude !== null
              ? `${beaconState.latitude.toFixed(5)}, ${beaconState.longitude.toFixed(5)}`
              : 'unknown'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">vueRadiusM:</span>
          <span className="text-cyan-300">{beaconState.radiusMeters} (1200-5000)</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">scopeKey:</span>
          <span className="text-yellow-300 text-[10px]">
            {beaconState.venueId ? `venue:${beaconState.venueId}` : beaconState.placeId ? `place:${beaconState.placeId?.substring(0, 12)}` : 'geo'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">lastHeartbeatAt:</span>
          <span className="text-cyan-300 text-[10px]">
            {beaconState.lastSeenAt ? new Date(beaconState.lastSeenAt).toLocaleTimeString() : 'never'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">presenceConnected:</span>
          <span className={presenceDebug.supabaseConnected ? 'text-green-400' : 'text-red-400'}>
            {presenceDebug.supabaseConnected ? 'YES' : 'NO'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">lastUpsertOk:</span>
          <span className={presenceDebug.lastUpsertSuccess ? 'text-green-400' : 'text-red-400'}>
            {presenceDebug.lastUpsertSuccess === null ? 'pending' : presenceDebug.lastUpsertSuccess ? 'YES' : 'NO'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">nearbyRaw/Filtered:</span>
          <span className="text-cyan-300">{presenceDebug.nearbyRawCount}/{presenceDebug.nearbyAfterDistanceCount}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">hb.lat/lng:</span>
          <span className="text-cyan-300 text-[10px]">
            {presenceDebug.localLat !== null ? `${presenceDebug.localLat.toFixed(4)},${presenceDebug.localLng?.toFixed(4)}` : 'no-geo'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">hb.venueId:</span>
          <span className="text-cyan-300">{presenceDebug.venueId || 'none'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">hb.placeId:</span>
          <span className="text-cyan-300 text-[10px]">{presenceDebug.placeId ? presenceDebug.placeId.substring(0, 12) : 'none'}</span>
        </div>
        {presenceDebug.lastUpsertError && (
          <div className="flex justify-between">
            <span className="text-white/60">hb.error:</span>
            <span className="text-red-400 text-[10px] max-w-[120px] truncate">{presenceDebug.lastUpsertError}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-white/60">mapVenueV1:</span>
          <span className={featureFlags.mapVenueSelectV1 ? 'text-green-400' : 'text-red-400'}>
            {featureFlags.mapVenueSelectV1 ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">stablePresenceV1:</span>
          <span className={featureFlags.presenceGroupingV2 ? 'text-green-400' : 'text-red-400'}>
            {featureFlags.presenceGroupingV2 ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
        <div className="text-white/60 font-semibold text-[10px] mb-1">Harmony Broker / Nearby</div>
        <div className="flex justify-between">
          <span className="text-white/60">env:</span>
          <span className="text-cyan-300">{auditInfo.buildEnv}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">selfFilter:</span>
          <span className={auditInfo.selfFilterApplied ? 'text-green-400' : 'text-red-400'}>
            {auditInfo.selfFilterApplied ? 'YES' : 'NO'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">nearbyCandidates:</span>
          <span className="text-cyan-300">{auditInfo.lastNearbyCandidateCount}</span>
        </div>
        {auditInfo.lastHeartbeatPayload && (
          <>
            <div className="flex justify-between">
              <span className="text-white/60">hb.mode:</span>
              <span className="text-cyan-300">{auditInfo.lastHeartbeatPayload.mode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">hb.sentAt:</span>
              <span className="text-cyan-300 text-[10px]">
                {auditInfo.lastHeartbeatPayload.sentAt ? new Date(auditInfo.lastHeartbeatPayload.sentAt).toLocaleTimeString() : 'n/a'}
              </span>
            </div>
          </>
        )}
        {auditInfo.lastNearbyParams && (
          <div className="flex justify-between">
            <span className="text-white/60">nearby.reqAt:</span>
            <span className="text-cyan-300 text-[10px]">
              {auditInfo.lastNearbyParams.requestedAt ? new Date(auditInfo.lastNearbyParams.requestedAt).toLocaleTimeString() : 'n/a'}
            </span>
          </div>
        )}
        {presenceDebug.exclusionReasons && (
          <div className="mt-1">
            <span className="text-white/60 text-[10px]">exclusions: </span>
            <span className="text-yellow-300 text-[10px]">
              {Object.entries(presenceDebug.exclusionReasons).filter(([,v]) => v > 0).map(([k,v]) => `${k}:${v}`).join(' ') || 'none'}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-white/60">harmonyBrokerV1:</span>
          <span className={featureFlags.harmonyBrokerV1 ? 'text-green-400' : 'text-red-400'}>
            {(featureFlags as any).harmonyBrokerV1 ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">datingSemanticsV1:</span>
          <span className={featureFlags.datingSemanticsV1 ? 'text-green-400' : 'text-red-400'}>
            {(featureFlags as any).datingSemanticsV1 ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
        <div className="text-white/60 font-semibold text-[10px] mb-1">Shadow Venues</div>
        <div className="flex justify-between">
          <span className="text-white/60">localFlag.enablePlaceShadowVenues:</span>
          <span className={featureFlags.enablePlaceShadowVenues ? 'text-green-400' : 'text-red-400'}>
            {featureFlags.enablePlaceShadowVenues ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">remoteFlag.placeShadowVenuesEnabled:</span>
          <span className={remoteFlagStore.getFlag('placeShadowVenuesEnabled') ? 'text-green-400' : 'text-red-400'}>
            {remoteFlagStore.getFlag('placeShadowVenuesEnabled') ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">effective flag:</span>
          <span className={effectiveShadow ? 'text-green-400' : 'text-red-400'}>
            {effectiveShadow ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">current place_id:</span>
          <span className="text-cyan-300 max-w-[120px] truncate">
            {placeStore.currentPlace?.placeId || 'none'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">resolveCallsThisSession:</span>
          <span className="text-cyan-300">{placeStore.resolveCallsThisSession}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/60">last remote flag fetch:</span>
          <span className="text-cyan-300 text-[10px]">
            {remoteFlagStore.lastFetch ? new Date(remoteFlagStore.lastFetch).toLocaleTimeString() : 'never'}
          </span>
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-white/10">
        <div className="text-white/60 font-semibold text-[10px] mb-1.5">Badge Debug</div>
        <div className="flex flex-col gap-1">
          {[
            { label: 'Simulate Check-In', action: () => tryAwardCheckInBadges() },
            { label: 'Simulate Wave', action: () => tryAwardWaveBadge() },
            { label: 'Simulate DM', action: () => tryAwardDMBadge() },
            { label: 'Simulate Match', action: () => tryAwardMatchBadge() },
            { label: 'Award Welcome', action: () => tryAwardWelcomeBadge() },
          ].map(({ label, action }) => (
            <button
              key={label}
              onClick={() => {
                action().then(() => console.log(`[BadgeDebug] ${label} triggered`));
              }}
              className="text-left px-2 py-1 rounded text-[10px] transition-colors"
              style={{
                background: 'rgba(45, 226, 230, 0.1)',
                border: '1px solid rgba(45, 226, 230, 0.25)',
                color: '#2DE2E6',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(45, 226, 230, 0.25)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(45, 226, 230, 0.1)';
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-white/10 text-white/40 text-[10px]">
        ?freezeAnimations=1 to pause
      </div>
    </div>
  );
}
