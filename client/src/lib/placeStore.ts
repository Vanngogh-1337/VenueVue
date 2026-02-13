import { create } from 'zustand';

export interface ResolvedPlace {
  id: number;
  placeId: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  types: string[] | null;
  isClaimed: boolean;
  claimedVenueId: number | null;
  distance: number;
  displayLabel: string | null;
}

interface PlaceState {
  currentPlace: ResolvedPlace | null;
  isOutAndAbout: boolean;
  lastResolveTime: number;
  resolveCallsThisSession: number;
  isResolving: boolean;
  
  resolvePlace: (lat: number, lng: number) => Promise<void>;
  clearPlace: () => void;
  getResolveCallCount: () => number;
}

const MIN_RESOLVE_INTERVAL = 3 * 60 * 1000; // 3 minutes

export const usePlaceStore = create<PlaceState>((set, get) => ({
  currentPlace: null,
  isOutAndAbout: false,
  lastResolveTime: 0,
  resolveCallsThisSession: 0,
  isResolving: false,

  resolvePlace: async (lat: number, lng: number) => {
    const state = get();
    
    // Throttle: don't resolve more than once per 3 minutes
    if (Date.now() - state.lastResolveTime < MIN_RESOLVE_INTERVAL && state.currentPlace) {
      return;
    }
    
    set({ isResolving: true });
    
    try {
      const res = await fetch(`/api/places/resolve?lat=${lat}&lng=${lng}`, {
        credentials: 'include',
      });
      const data = await res.json();
      
      set((s) => ({
        resolveCallsThisSession: s.resolveCallsThisSession + 1,
        lastResolveTime: Date.now(),
        isResolving: false,
      }));
      
      if (data.status === 'PLACE_FOUND' && data.place) {
        set({
          currentPlace: data.place,
          isOutAndAbout: false,
        });
      } else {
        set({
          currentPlace: null,
          isOutAndAbout: true,
        });
      }
    } catch (err) {
      console.warn('[PlaceStore] Resolve error:', err);
      set({ isResolving: false, isOutAndAbout: true, currentPlace: null });
    }
  },
  
  clearPlace: () => {
    set({ currentPlace: null, isOutAndAbout: false });
  },
  
  getResolveCallCount: () => get().resolveCallsThisSession,
}));
