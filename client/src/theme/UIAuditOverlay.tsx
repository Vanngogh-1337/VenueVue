import { useEffect, useState } from 'react';
import { THEME_TOKENS } from './tokens';

export function UIAuditOverlay() {
  const [show, setShow] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('uiAudit') === '1') {
      setShow(true);
      const root = document.documentElement;
      const computed = getComputedStyle(root);
      const vals: Record<string, string> = {};
      for (const [key, cssVar] of Object.entries(THEME_TOKENS)) {
        vals[key] = computed.getPropertyValue(cssVar).trim() || '(unset)';
      }
      vals['data-theme'] = root.getAttribute('data-theme') || '(unset)';
      vals['data-theme-tint'] = root.getAttribute('data-theme-tint') || '(unset)';
      vals['class'] = root.className;
      vals['OS prefers-dark'] = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'yes' : 'no';
      setValues(vals);
    }
  }, []);

  if (!show) return null;

  return (
    <div style={{
      position: 'fixed', top: 8, right: 8, zIndex: 99999,
      background: 'rgba(0,0,0,0.85)', color: '#0ff', padding: '12px 16px',
      borderRadius: 12, fontSize: 11, fontFamily: 'monospace',
      maxHeight: '60vh', overflowY: 'auto', border: '1px solid rgba(0,255,255,0.3)',
      pointerEvents: 'auto', backdropFilter: 'blur(12px)',
    }}>
      <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 13 }}>UI Audit Overlay</div>
      {Object.entries(values).map(([k, v]) => (
        <div key={k} style={{ display: 'flex', gap: 8, marginBottom: 2 }}>
          <span style={{ color: '#888', minWidth: 160 }}>{k}:</span>
          <span style={{
            color: v.startsWith('#') || v.startsWith('rgb') || v.startsWith('hsl') ? v : '#0ff'
          }}>{v}</span>
          {(v.startsWith('#') || v.startsWith('rgb')) && (
            <span style={{
              width: 12, height: 12, borderRadius: 3,
              background: v, border: '1px solid rgba(255,255,255,0.2)',
              display: 'inline-block', flexShrink: 0
            }} />
          )}
        </div>
      ))}
    </div>
  );
}
