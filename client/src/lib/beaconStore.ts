import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { updateBeaconState } from './api';
import { queryClient } from './queryClient';
import { startHeartbeat, stopHeartbeat, startLocationWatch, stopLocationWatch, updateHeartbeatParams, isHeartbeatRunning } from './presenceService';
import { featureFlags } from './featureFlags';
import { normalizeBeaconMode, normalizePresenceState } from './presenceNormalize';

export type BeaconMode = 'dating' | 'business' | 'academic' | 'social';
export type PresenceState = 'checked_in' | 'out_and_about' | 'off_grid';

export interface DatingCriteria {
  ageMin: number;
  ageMax: number;
  optional?: 'intent' | 'language' | 'distanceStrictness';
  optionalValue?: string;
}

export interface BeaconSession {
  mode: BeaconMode;
  state: 'off' | 'on';
  presence: PresenceState;
  startedAt: string | null;
  lastSeenAt: string | null;
  radiusMeters: number;
  boostActive: boolean;
  criteria?: DatingCriteria;
  latitude?: number | null;
  longitude?: number | null;
  venueId?: number | null;
  placeId?: string | null;
}

interface BeaconState {
  enabled: boolean;
  mode: BeaconMode;
  syncing: boolean;
  presence: PresenceState;
  latitude: number | null;
  longitude: number | null;
  radiusMeters: number;
  boostActive: boolean;
  venueId: number | null;
  placeId: string | null;
  datingCriteria: DatingCriteria;
  lastSeenAt: string | null;
  userId: number | null;

  toggleBeacon: () => void;
  setEnabled: (enabled: boolean) => void;
  setMode: (mode: BeaconMode) => void;
  setPresence: (presence: PresenceState) => void;
  setLocation: (lat: number, lng: number) => void;
  setVenueId: (venueId: number | null) => void;
  setPlaceId: (placeId: string | null) => void;
  setDatingCriteria: (criteria: Partial<DatingCriteria>) => void;
  setRadiusMeters: (radius: number) => void;
  syncWithServer: (enabled: boolean, mode: BeaconMode) => Promise<void>;
  initFromUser: (beaconEnabled: boolean | null | undefined, beaconMode: string | null | undefined, userId?: number) => void;
  getSession: () => BeaconSession;
  enforceInvariants: () => void;
}

function startPresenceHeartbeat(state: BeaconState) {
  if (featureFlags.enablePresenceBackendV1 && state.userId) {
    startHeartbeat(
      state.userId,
      normalizeBeaconMode(state.mode),
      normalizePresenceState(state.presence),
      state.venueId,
      state.boostActive,
      state.placeId || null
    );
  }
}

function stopPresenceHeartbeat() {
  if (featureFlags.enablePresenceBackendV1) {
    stopHeartbeat();
    stopLocationWatch();
    if (featureFlags.enablePresenceBackendV1) {
      fetch('/api/presence/heartbeat', { method: 'DELETE', credentials: 'include' }).catch(() => {});
    }
  }
}

export const useBeaconStore = create<BeaconState>()(
  persist(
    (set, get) => ({
      enabled: false,
      mode: 'social' as BeaconMode,
      syncing: false,
      presence: 'off_grid' as PresenceState,
      latitude: null,
      longitude: null,
      radiusMeters: 2500,
      boostActive: false,
      venueId: null,
      placeId: null,
      datingCriteria: { ageMin: 18, ageMax: 99 },
      lastSeenAt: null,
      userId: null,

      toggleBeacon: () => {
        const state = get();
        const newEnabled = !state.enabled;
        
        const updates: Partial<BeaconState> = {
          enabled: newEnabled,
          lastSeenAt: newEnabled ? new Date().toISOString() : null,
        };
        if (newEnabled && state.presence === 'off_grid') {
          updates.presence = 'out_and_about';
        }
        
        set(updates);
        get().syncWithServer(newEnabled, state.mode);

        if (featureFlags.enablePresenceBackendV1) {
          if (newEnabled) {
            startLocationWatch();
            const current = get();
            startPresenceHeartbeat(current);
          } else {
            stopPresenceHeartbeat();
          }
        }
      },

      setEnabled: (enabled) => {
        const state = get();
        const updates: Partial<BeaconState> = {
          enabled,
          lastSeenAt: enabled ? new Date().toISOString() : null,
        };
        if (enabled && state.presence === 'off_grid') {
          updates.presence = 'out_and_about';
        }
        
        set(updates);
        get().syncWithServer(enabled, state.mode);

        if (featureFlags.enablePresenceBackendV1) {
          if (enabled) {
            startLocationWatch();
            const current = get();
            startPresenceHeartbeat(current);
          } else {
            stopPresenceHeartbeat();
          }
        }
      },

      setMode: (mode) => {
        const state = get();
        if (mode === 'dating' && state.enabled && !['checked_in', 'out_and_about'].includes(state.presence)) {
          set({ enabled: false, mode });
        } else {
          set({ mode });
        }
        get().syncWithServer(get().enabled, mode);

        const current = get();
        if (featureFlags.enablePresenceBackendV1 && current.enabled && current.userId) {
          updateHeartbeatParams(
            normalizeBeaconMode(mode),
            normalizePresenceState(current.presence),
            current.venueId,
            current.boostActive,
            current.placeId || null
          );
        }
      },

      setPresence: (presence) => {
        const state = get();
        if (presence === 'off_grid' && state.enabled) {
          set({ presence, enabled: false });
          get().syncWithServer(false, state.mode);
          if (featureFlags.enablePresenceBackendV1) {
            stopPresenceHeartbeat();
          }
        } else if (state.mode === 'dating' && state.enabled && !['checked_in', 'out_and_about'].includes(presence)) {
          set({ presence, enabled: false });
          get().syncWithServer(false, state.mode);
          if (featureFlags.enablePresenceBackendV1) {
            stopPresenceHeartbeat();
          }
        } else {
          set({ presence });
          const current = get();
          if (featureFlags.enablePresenceBackendV1 && current.enabled && current.userId) {
            updateHeartbeatParams(
              normalizeBeaconMode(current.mode),
              normalizePresenceState(presence),
              current.venueId,
              current.boostActive,
              current.placeId || null
            );
          }
        }
      },

      setLocation: (lat, lng) => {
        set({ latitude: lat, longitude: lng, lastSeenAt: new Date().toISOString() });
        if (get().presence === 'off_grid') {
          set({ presence: 'out_and_about' });
        }
      },

      setPlaceId: (placeId: string | null) => {
        set({ placeId });

        const current = get();
        if (featureFlags.enablePresenceBackendV1 && current.enabled && current.userId) {
          updateHeartbeatParams(
            normalizeBeaconMode(current.mode),
            normalizePresenceState(current.presence),
            current.venueId,
            current.boostActive,
            placeId
          );
        }
      },

      setVenueId: (venueId) => {
        set({ 
          venueId,
          presence: venueId ? 'checked_in' : (get().latitude ? 'out_and_about' : 'off_grid')
        });

        const current = get();
        if (featureFlags.enablePresenceBackendV1 && current.enabled && current.userId) {
          updateHeartbeatParams(
            normalizeBeaconMode(current.mode),
            normalizePresenceState(current.presence),
            venueId,
            current.boostActive,
            current.placeId || null
          );
        }
      },

      setDatingCriteria: (criteria) => {
        set({ datingCriteria: { ...get().datingCriteria, ...criteria } });
      },

      setRadiusMeters: (radius) => {
        set({ radiusMeters: Math.min(Math.max(radius, 1200), 5000) });
      },

      syncWithServer: async (enabled: boolean, mode: BeaconMode) => {
        set({ syncing: true });
        try {
          await updateBeaconState(enabled, mode);
          queryClient.setQueryData(['/api/auth/user'], (old: any) => {
            if (!old?.user) return old;
            return {
              ...old,
              user: {
                ...old.user,
                beaconEnabled: enabled,
                beaconMode: mode,
              },
            };
          });
        } catch (error) {
          console.error('Failed to sync beacon state:', error);
        } finally {
          set({ syncing: false });
        }
      },

      initFromUser: (beaconEnabled, beaconMode, userId?) => {
        const current = get();
        if (current.syncing) return;
        const newEnabled = beaconEnabled ?? false;
        const newMode = (beaconMode as BeaconMode) ?? 'social';
        const newUserId = userId ?? null;

        const stateChanged = current.userId !== newUserId ||
            current.enabled !== newEnabled ||
            current.mode !== newMode;

        if (stateChanged) {
          set({
            enabled: newEnabled,
            mode: newMode,
            userId: newUserId,
          });
        }

        const updated = get();
        if (featureFlags.enablePresenceBackendV1 && updated.enabled && updated.userId) {
          if (stateChanged || !isHeartbeatRunning()) {
            startLocationWatch();
            startPresenceHeartbeat(updated);
          }
        }
      },

      getSession: (): BeaconSession => {
        const s = get();
        return {
          mode: s.mode,
          state: s.enabled ? 'on' : 'off',
          presence: s.presence,
          startedAt: s.enabled ? s.lastSeenAt : null,
          lastSeenAt: s.lastSeenAt,
          radiusMeters: s.radiusMeters,
          boostActive: s.boostActive,
          criteria: s.mode === 'dating' ? s.datingCriteria : undefined,
          latitude: s.latitude,
          longitude: s.longitude,
          venueId: s.venueId,
          placeId: s.placeId,
        };
      },

      enforceInvariants: () => {
        const s = get();
        if (s.presence === 'off_grid' && s.enabled) {
          set({ enabled: false });
          get().syncWithServer(false, s.mode);
        }
        if (s.mode === 'dating' && s.enabled && !['checked_in', 'out_and_about'].includes(s.presence)) {
          set({ enabled: false });
          get().syncWithServer(false, s.mode);
        }
      },
    }),
    {
      name: 'venuevue-beacon-state',
    }
  )
);
