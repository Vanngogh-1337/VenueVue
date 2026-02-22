import { useState, useEffect } from 'react';
import { getDebugParams } from '@/lib/featureFlags';
import { featureFlags } from '@/lib/featureFlags';

export default function UIAuditOverlay() {
  const { uiAudit } = getDebugParams();
  const [info, setInfo] = useState<Record<string, string>>({});
  const [overflowElement, setOverflowElement] = useState<string | null>(null);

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

  useEffect(() => {
    if (!uiAudit) return;
    
    const checkOverflow = () => {
      const docEl = document.documentElement;
      if (docEl.scrollWidth > window.innerWidth + 2) {
        const elements = Array.from(document.querySelectorAll('*'));
        let offender: string | null = null;
        for (const el of elements) {
          const rect = el.getBoundingClientRect();
          if (rect.right > window.innerWidth + 2) {
            const tag = el.tagName.toLowerCase();
            const id = el.id ? `#${el.id}` : '';
            const cls = el.className && typeof el.className === 'string' 
              ? `.${el.className.split(' ').filter(Boolean).slice(0, 2).join('.')}` 
              : '';
            offender = `${tag}${id}${cls}`;
            break;
          }
        }
        setOverflowElement(offender || 'unknown element');
        console.warn('[UIAudit] Horizontal overflow detected! Offender:', offender);
      } else {
        setOverflowElement(null);
      }
    };

    const interval = setInterval(checkOverflow, 2000);
    checkOverflow();
    return () => clearInterval(interval);
  }, [uiAudit]);

  if (!uiAudit) return null;

  return (
    <>
      {overflowElement && (
        <div data-testid="overflow-sentry-banner" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          background: 'rgba(220, 38, 38, 0.95)',
          color: '#fff',
          padding: '8px 16px',
          fontSize: 13,
          fontFamily: 'monospace',
          zIndex: 100000,
          textAlign: 'center',
        }}>
          ⚠️ OVERFLOW: {overflowElement} exceeds viewport width
        </div>
      )}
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
        {['harmonyBrokerV1', 'datingSemanticsV1', 'presenceDiagV1', 'discoveryStableMergeV1', 'mobileWebHardeningV1'].map(f => (
          <div key={f} style={{ color: (featureFlags as any)[f] ? '#0f0' : '#f00' }}>
            {f}: {String((featureFlags as any)[f])}
          </div>
        ))}
      </div>
      </div>
    </>
  );
}
