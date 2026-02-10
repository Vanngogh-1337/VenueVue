import { useState, useEffect } from 'react';
import { getPresenceDebugState, checkPresenceStatus, type PresenceDebugState } from '@/lib/presenceService';
import { featureFlags, getDebugParams } from '@/lib/featureFlags';
import { useBeaconStore } from '@/lib/beaconStore';
import { normalizeBeaconMode, normalizePresenceState } from '@/lib/presenceNormalize';

function StatusDot({ ok }: { ok: boolean | null }) {
  if (ok === null) return <span className="inline-block w-2 h-2 rounded-full bg-gray-500" />;
  return <span className={`inline-block w-2 h-2 rounded-full ${ok ? 'bg-green-400' : 'bg-red-400'}`} />;
}

function Val({ children, ok }: { children: React.ReactNode; ok?: boolean | null }) {
  let color = 'text-white';
  if (ok === true) color = 'text-green-400';
  if (ok === false) color = 'text-red-400';
  return <span className={color}>{children}</span>;
}

export function PresenceDebugOverlay() {
  const debug = getDebugParams();

  if (!debug.uiAudit || !featureFlags.enablePresenceBackendV1) return null;

  return <PresenceDebugPanel />;
}

function PresenceDebugPanel() {
  const [expanded, setExpanded] = useState(false);
  const [state, setState] = useState<PresenceDebugState>(getPresenceDebugState());
  const store = useBeaconStore();

  useEffect(() => {
    checkPresenceStatus();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setState(getPresenceDebugState());
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const session = store.getSession();

  if (!expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="fixed bottom-4 left-4 z-50 px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider vv-glass-v3 vv-glass-card"
        data-glass="true"
        style={{ color: 'hsla(187, 92%, 49%, 0.9)' }}
      >
        Presence Debug
      </button>
    );
  }

  return (
    <div
      className="fixed bottom-4 left-4 z-50 max-w-xs max-h-[50vh] overflow-y-auto p-3 rounded-lg text-xs font-mono vv-glass-v3 vv-glass-card"
      data-glass="true"
      style={{
        color: 'hsla(187, 92%, 49%, 0.9)',
      }}
      data-testid="presenceDebug.overlay"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="font-bold text-[11px] uppercase tracking-wider">Presence Debug</span>
        <button
          onClick={() => setExpanded(false)}
          className="text-[10px] opacity-70 hover:opacity-100"
        >
          ▼
        </button>
      </div>

      <div className="space-y-2">
        <Section title="Connection">
          <Row label="supabase"><StatusDot ok={state.supabaseConnected} /> <Val ok={state.supabaseConnected}>{state.supabaseConnected ? 'connected' : 'disconnected'}</Val></Row>
          {state.supabaseError && <Row label="error"><Val ok={false}>{state.supabaseError}</Val></Row>}
        </Section>

        <Section title="Table">
          <Row label="tableOk"><StatusDot ok={state.tableOk} /> <Val ok={state.tableOk}>{state.tableOk ? 'ok' : 'fail'}</Val></Row>
          {state.tableError && <Row label="error"><Val ok={false}>{state.tableError}</Val></Row>}
        </Section>

        <Section title="Identity">
          <Row label="userId"><Val>{state.userId ?? 'null'}</Val></Row>
        </Section>

        <Section title="Beacon">
          <Row label="beaconOn"><Val ok={state.beaconOn}>{state.beaconOn ? 'ON' : 'OFF'}</Val></Row>
          <Row label="mode (raw)"><Val>{session.mode}</Val></Row>
          <Row label="mode (norm)"><Val>{normalizeBeaconMode(session.mode)}</Val></Row>
          <Row label="presence"><Val>{state.presenceState}</Val></Row>
          <Row label="venueId"><Val>{state.venueId ?? 'none'}</Val></Row>
        </Section>

        <Section title="Location">
          <Row label="lat"><Val>{state.localLat?.toFixed(5) ?? 'null'}</Val></Row>
          <Row label="lng"><Val>{state.localLng?.toFixed(5) ?? 'null'}</Val></Row>
          <Row label="accuracy"><Val>{state.localAccuracy != null ? `${state.localAccuracy.toFixed(1)}m` : 'null'}</Val></Row>
          <Row label="timestamp"><Val>{state.locationTimestamp ? new Date(state.locationTimestamp).toLocaleTimeString() : 'null'}</Val></Row>
        </Section>

        <Section title="Heartbeat">
          <Row label="lastAttempt"><Val>{state.lastUpsertAttempt ? new Date(state.lastUpsertAttempt).toLocaleTimeString() : 'never'}</Val></Row>
          <Row label="success"><StatusDot ok={state.lastUpsertSuccess} /> <Val ok={state.lastUpsertSuccess}>{state.lastUpsertSuccess === null ? 'n/a' : state.lastUpsertSuccess ? 'yes' : 'no'}</Val></Row>
          {state.lastUpsertError && <Row label="error"><Val ok={false}>{state.lastUpsertError}</Val></Row>}
          <Row label="serverAt"><Val>{state.serverUpdatedAt ? new Date(state.serverUpdatedAt).toLocaleTimeString() : 'null'}</Val></Row>
        </Section>

        <Section title="Nearby">
          <Row label="rawCount"><Val>{state.nearbyRawCount}</Val></Row>
          <Row label="afterDist"><Val>{state.nearbyAfterDistanceCount}</Val></Row>
        </Section>

        <Section title="Exclusions">
          {Object.entries(state.exclusionReasons).map(([key, val]) => (
            <Row key={key} label={key}><Val ok={val === 0 ? true : false}>{val}</Val></Row>
          ))}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider opacity-60 mb-0.5">{title}</div>
      <div className="space-y-0.5 pl-1">{children}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-1">
      <span className="opacity-60 shrink-0">{label}:</span>
      <span className="truncate">{children}</span>
    </div>
  );
}
