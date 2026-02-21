import { useState, useEffect } from 'react';
import { getDebugParams } from '@/lib/featureFlags';
import { featureFlags } from '@/lib/featureFlags';

export default function UIAuditOverlay() {
  const { uiAudit } = getDebugParams();
  const [info, setInfo] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!uiAudit) return;

    const update = () => {
      const vvh = window.visualViewport?.height;
      const safeTop = getComputedStyle(document.documentElement).getPropertyValue('--vv-safe-top').trim() || '0px';
      const safeBottom = getComputedStyle(document.documentElement).getPropertyValue('--vv-safe-bottom').trim() || '0px';
      const navH = getComputedStyle(document.documentElement).getPropertyValue('--vv-nav-h').trim() || 'unset';

      setInfo({
        viewport: `${window.innerWidth}×${window.innerHeight}`,
        visualVH: vvh ? `${Math.round(vvh)}px` : 'n/a',
        safeTop,
        safeBottom,
        navH,
        route: window.location.pathname,
        modals: String(document.querySelectorAll('[role="dialog"]').length),
      });
    };

    update();
    const id = setInterval(update, 1000);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      clearInterval(id);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [uiAudit]);

  if (!uiAudit) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 4,
        left: 4,
        zIndex: 99999,
        background: 'rgba(0,0,0,0.85)',
        color: '#0ff',
        fontSize: 10,
        fontFamily: 'monospace',
        padding: '6px 10px',
        borderRadius: 8,
        pointerEvents: 'none',
        lineHeight: 1.6,
        maxWidth: 220,
        border: '1px solid rgba(0,255,255,0.3)',
      }}
      data-testid="ui-audit-overlay"
    >
      {Object.entries(info).map(([k, v]) => (
        <div key={k}><span style={{ color: '#888' }}>{k}:</span> {v}</div>
      ))}
      <div style={{ marginTop: 4, borderTop: '1px solid #333', paddingTop: 4 }}>
        <span style={{ color: '#888' }}>flags:</span>
        {['mobileWebHardeningV1', 'storyComposerV2', 'storyViewerV2', 'peopleHereModalPerfV1'].map(f => (
          <div key={f} style={{ color: (featureFlags as any)[f] ? '#0f0' : '#f00' }}>
            {f}: {String((featureFlags as any)[f])}
          </div>
        ))}
      </div>
    </div>
  );
}
