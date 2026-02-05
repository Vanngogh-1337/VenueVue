import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type BeaconMode = 'dating' | 'business' | 'academic' | 'social';

interface BeaconState {
  enabled: boolean;
  mode: BeaconMode;
  toggleBeacon: () => void;
  setEnabled: (enabled: boolean) => void;
  setMode: (mode: BeaconMode) => void;
}

export const useBeaconStore = create<BeaconState>()(
  persist(
    (set) => ({
      enabled: false,
      mode: 'social',
      toggleBeacon: () => set((state) => ({ enabled: !state.enabled })),
      setEnabled: (enabled) => set({ enabled }),
      setMode: (mode) => set({ mode }),
    }),
    {
      name: 'venuevue-beacon-state',
    }
  )
);
