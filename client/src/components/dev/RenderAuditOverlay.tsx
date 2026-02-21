import { useState, useEffect, useRef, useCallback } from 'react';
import { getDebugParams } from '@/lib/featureFlags';

interface RenderEntry {
  name: string;
  mountCount: number;
  renderCount: number;
  lastMountTime: number;
}

const registry = new Map<string, RenderEntry>();
let listeners: Array<() => void> = [];

function notify() {
  listeners.forEach(fn => fn());
}

export function registerRender(name: string) {
  const entry = registry.get(name);
  if (entry) {
    entry.renderCount++;
  } else {
    registry.set(name, { name, mountCount: 1, renderCount: 1, lastMountTime: Date.now() });
  }
  notify();
}

export function registerMount(name: string) {
  const entry = registry.get(name);
  if (entry) {
    entry.mountCount++;
    entry.lastMountTime = Date.now();
  } else {
    registry.set(name, { name, mountCount: 1, renderCount: 0, lastMountTime: Date.now() });
  }
  notify();
}

export function useRenderAudit(componentName: string) {
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      registerMount(componentName);
    }
    return () => {
      mountedRef.current = false;
    };
  }, [componentName]);

  registerRender(componentName);
}

export default function RenderAuditOverlay() {
  const { renderAudit } = getDebugParams();
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    if (!renderAudit) return;
    const cb = () => forceUpdate(n => n + 1);
    listeners.push(cb);
    return () => {
      listeners = listeners.filter(fn => fn !== cb);
    };
  }, [renderAudit]);

  if (!renderAudit) return null;

  const entries = Array.from(registry.values()).sort((a, b) => b.mountCount - a.mountCount);
  const hasIssues = entries.some(e => e.mountCount > 3);

  return (
    <div
      data-testid="render-audit-overlay"
      style={{
        position: 'fixed',
        bottom: 'calc(var(--vv-nav-h, 64px) + 8px)',
        right: 8,
        zIndex: 99999,
        background: hasIssues ? 'rgba(220,38,38,0.92)' : 'rgba(0,0,0,0.88)',
        color: '#fff',
        padding: '8px 12px',
        borderRadius: 8,
        fontSize: 11,
        fontFamily: 'monospace',
        maxHeight: 200,
        overflowY: 'auto',
        minWidth: 200,
        backdropFilter: 'none',
        pointerEvents: 'auto',
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12 }}>
        Render Audit {hasIssues ? '⚠️' : '✅'}
      </div>
      {entries.length === 0 && <div style={{ opacity: 0.6 }}>No tracked components</div>}
      {entries.map(e => (
        <div key={e.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, opacity: e.mountCount > 3 ? 1 : 0.7 }}>
          <span style={{ color: e.mountCount > 3 ? '#fca5a5' : '#a5f3fc' }}>{e.name}</span>
          <span>M:{e.mountCount} R:{e.renderCount}</span>
        </div>
      ))}
    </div>
  );
}
