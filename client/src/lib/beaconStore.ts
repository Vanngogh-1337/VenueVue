import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { updateBeaconState } from './api';

export type BeaconMode = 'dating' | 'business' | 'academic' | 'social';

interface BeaconState {
  enabled: boolean;
  mode: BeaconMode;
  syncing: boolean;
  toggleBeacon: () => void;
  setEnabled: (enabled: boolean) => void;
  setMode: (mode: BeaconMode) => void;
  syncWithServer: (enabled: boolean, mode: BeaconMode) => Promise<void>;
  initFromUser: (beaconEnabled: boolean | null | undefined, beaconMode: string | null | undefined) => void;
}

export const useBeaconStore = create<BeaconState>()(
  persist(
    (set, get) => ({
      enabled: false,
      mode: 'social',
      syncing: false,
      toggleBeacon: () => {
        const newEnabled = !get().enabled;
        set({ enabled: newEnabled });
        get().syncWithServer(newEnabled, get().mode);
      },
      setEnabled: (enabled) => {
        set({ enabled });
        get().syncWithServer(enabled, get().mode);
      },
      setMode: (mode) => {
        set({ mode });
        get().syncWithServer(get().enabled, mode);
      },
      syncWithServer: async (enabled: boolean, mode: BeaconMode) => {
        set({ syncing: true });
        try {
          await updateBeaconState(enabled, mode);
        } catch (error) {
          console.error('Failed to sync beacon state:', error);
        } finally {
          set({ syncing: false });
        }
      },
      initFromUser: (beaconEnabled, beaconMode) => {
        set({
          enabled: beaconEnabled ?? false,
          mode: (beaconMode as BeaconMode) ?? 'social'
        });
      }
    }),
    {
      name: 'venuevue-beacon-state',
    }
  )
);
