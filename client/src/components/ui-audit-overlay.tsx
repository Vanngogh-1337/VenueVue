import { useEffect, useState } from 'react';
import { featureFlags, getDebugParams, applyDebugModes } from '@/lib/featureFlags';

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

  useEffect(() => {
    const params = getDebugParams();
    setDebugState(params);
    setIsVisible(params.uiAudit);
    applyDebugModes();
    
    const timer = setTimeout(() => {
      setGlassCheck(runVVGlassChecks());
    }, 1000);
    
    return () => clearTimeout(timer);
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
      
      <div className="mt-2 pt-2 border-t border-white/10 text-white/40 text-[10px]">
        ?freezeAnimations=1 to pause
      </div>
    </div>
  );
}
