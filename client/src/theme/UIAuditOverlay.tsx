import { useEffect, useState, useCallback } from 'react';
import { THEME_TOKENS } from './tokens';

interface TierATarget {
  label: string;
  selector: string;
  property: string;
  status: 'PASS' | 'FAIL' | 'NOT_FOUND';
  actual: string;
  expected: string;
}

function colorToHue(color: string): number | null {
  const el = document.createElement('div');
  el.style.color = color;
  document.body.appendChild(el);
  const computed = getComputedStyle(el).color;
  document.body.removeChild(el);
  const m = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return null;
  const r = parseInt(m[1]) / 255, g = parseInt(m[2]) / 255, b = parseInt(m[3]) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  let h = 0;
  const d = max - min;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return Math.round(h);
}

function checkTarget(selector: string, property: string, expectedHue: number): TierATarget & { el: Element | null } {
  const el = document.querySelector(selector);
  if (!el) return { label: '', selector, property, status: 'NOT_FOUND', actual: '', expected: '', el: null };
  const computed = getComputedStyle(el);
  const actual = computed.getPropertyValue(property).trim();
  const hue = colorToHue(actual);
  const hueTolerance = 15;
  const pass = hue !== null && Math.abs(hue - expectedHue) < hueTolerance;
  return {
    label: '', selector, property,
    status: pass ? 'PASS' : 'FAIL',
    actual: `${actual} (hue:${hue ?? '?'})`,
    expected: `hue ~${expectedHue}`,
    el,
  };
}

export function UIAuditOverlay() {
  const [show, setShow] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [targets, setTargets] = useState<TierATarget[]>([]);
  const [accentHue, setAccentHue] = useState(187);
  const [overflowItems, setOverflowItems] = useState<{selector: string; scrollH: number; clientH: number; overflow: string}[]>([]);

  const runAudit = useCallback(() => {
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

    const hue = parseInt(computed.getPropertyValue('--vv-accent-h').trim()) || 187;
    setAccentHue(hue);

    const tierAChecks: { label: string; selector: string; property: string }[] = [
      { label: 'Active sidebar item', selector: '.vv-neon-active', property: 'color' },
      { label: 'Switch ON state', selector: 'button[role="switch"][data-state="checked"]', property: 'background-color' },
      { label: 'Slider thumb', selector: '[data-radix-slider-thumb]', property: 'background-color' },
      { label: 'Save Theme btn', selector: 'button.bg-accent', property: 'background-color' },
      { label: 'Notification badge', selector: '.vv-badge-count', property: 'background-color' },
    ];

    const results: TierATarget[] = tierAChecks.map(t => {
      const r = checkTarget(t.selector, t.property, hue);
      return { ...r, label: t.label };
    });
    setTargets(results);

    const overflows: typeof overflowItems = [];
    document.querySelectorAll('[class*="glass"], [class*="vv-glass"], [data-testid*="glass"]').forEach(el => {
      const style = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && (style.overflow === 'hidden' || style.overflowY === 'hidden')) {
        const classes = (el as HTMLElement).className?.split(' ').filter(c => c.includes('glass') || c.includes('card')).join('.') || '';
        overflows.push({
          selector: el.tagName.toLowerCase() + (classes ? '.' + classes : '') + (el.getAttribute('data-testid') ? `[data-testid="${el.getAttribute('data-testid')}"]` : ''),
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          overflow: style.overflow + '/' + style.overflowY,
        });
      }
    });
    setOverflowItems(overflows);
    if (overflows.length > 0) {
      console.warn('[UIAudit] Overflow issues found:', overflows);
    }

    document.querySelectorAll('[data-overflow-audit]').forEach(el => (el as HTMLElement).removeAttribute('data-overflow-audit'));
    overflows.forEach(item => {
      const el = document.querySelector(item.selector);
      if (el) (el as HTMLElement).setAttribute('data-overflow-audit', 'true');
    });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('uiAudit') === '1') {
      setShow(true);
      setTimeout(runAudit, 500);
    }
    if (!document.getElementById('ui-audit-overflow-css')) {
      const style = document.createElement('style');
      style.id = 'ui-audit-overflow-css';
      style.textContent = '[data-overflow-audit="true"] { outline: 2px dashed #ef4444 !important; outline-offset: 2px; }';
      document.head.appendChild(style);
    }
  }, [runAudit]);

  if (!show) return null;

  const statusColor = (s: string) => s === 'PASS' ? '#22c55e' : s === 'FAIL' ? '#ef4444' : '#888';

  return (
    <div style={{
      position: 'fixed', top: 8, right: 8, zIndex: 99999,
      background: 'rgba(0,0,0,0.92)', color: '#e0e0e0', padding: '14px 18px',
      borderRadius: 14, fontSize: 11, fontFamily: 'monospace',
      maxHeight: '70vh', overflowY: 'auto', width: 380,
      border: '1px solid rgba(255,255,255,0.15)',
      pointerEvents: 'auto', backdropFilter: 'blur(16px)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontWeight: 'bold', fontSize: 13 }}>UI Audit Panel</span>
        <button onClick={runAudit} style={{ background: 'var(--vv-accent)', color: '#000', border: 0, padding: '2px 10px', borderRadius: 6, fontSize: 10, cursor: 'pointer' }}>
          Re-scan
        </button>
      </div>

      <div style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 8, marginBottom: 8 }}>
        <div style={{ fontWeight: 'bold', fontSize: 11, marginBottom: 4, color: '#aaa' }}>ACCENT STATE</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span>accentHue: <strong style={{ color: 'var(--vv-accent)' }}>{accentHue}deg</strong></span>
          <div style={{ width: 20, height: 20, borderRadius: 6, background: 'var(--vv-accent)', border: '1px solid rgba(255,255,255,0.2)' }} />
        </div>
      </div>

      <div style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 8, marginBottom: 8 }}>
        <div style={{ fontWeight: 'bold', fontSize: 11, marginBottom: 6, color: '#aaa' }}>TIER A TARGETS</div>
        {targets.map((t, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 4, alignItems: 'center' }}>
            <span style={{ color: statusColor(t.status), fontWeight: 'bold', minWidth: 55 }}>[{t.status}]</span>
            <span style={{ minWidth: 130 }}>{t.label}</span>
            <span style={{ color: '#666', fontSize: 10 }}>{t.actual || '—'}</span>
          </div>
        ))}
      </div>

      <div style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 8, marginBottom: 8 }}>
        <div style={{ fontWeight: 'bold', fontSize: 11, marginBottom: 6, color: '#aaa' }}>OVERFLOW AUDIT</div>
        {overflowItems.length === 0 ? (
          <div style={{ color: '#22c55e', fontSize: 10 }}>✅ No overflow issues detected</div>
        ) : overflowItems.map((item, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 4, alignItems: 'center', fontSize: 10 }}>
            <span style={{ color: '#ef4444', fontWeight: 'bold' }}>⚠️</span>
            <span style={{ color: '#e0e0e0', wordBreak: 'break-all' }}>{item.selector}</span>
            <span style={{ color: '#888' }}>{item.scrollH}px/{item.clientH}px</span>
          </div>
        ))}
      </div>

      <div>
        <div style={{ fontWeight: 'bold', fontSize: 11, marginBottom: 4, color: '#aaa' }}>CSS TOKENS</div>
        {Object.entries(values).map(([k, v]) => (
          <div key={k} style={{ display: 'flex', gap: 6, marginBottom: 2 }}>
            <span style={{ color: '#666', minWidth: 150, fontSize: 10 }}>{k}:</span>
            <span style={{ fontSize: 10 }}>{v}</span>
            {(v.startsWith('#') || v.startsWith('rgb') || v.startsWith('hsl')) && (
              <span style={{ width: 10, height: 10, borderRadius: 2, background: v, border: '1px solid rgba(255,255,255,0.2)', display: 'inline-block', flexShrink: 0 }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
