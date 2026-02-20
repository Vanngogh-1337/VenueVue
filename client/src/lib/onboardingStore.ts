import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { MAX_TAB_EXPOSURES, type TabCoachmarkKey } from '@/content/onboardingCopy';

interface OnboardingState {
  globalCompleted: boolean;
  tabSeenCounts: Record<string, number>;
  lastShownAt: number | null;
  sessionShownCount: number;
  
  // Actions
  completeGlobalTour: () => void;
  incrementTabSeen: (tab: string) => void;
  shouldShowTabCoachmark: (tab: string) => boolean;
  shouldShowGlobalTour: () => boolean;
  markSessionShown: () => void;
  resetAllOnboarding: () => void;
  canShowInSession: () => boolean;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      globalCompleted: false,
      tabSeenCounts: {},
      lastShownAt: null,
      sessionShownCount: 0,

      completeGlobalTour: () => set({ globalCompleted: true }),

      incrementTabSeen: (tab: string) => {
        const counts = { ...get().tabSeenCounts };
        counts[tab] = (counts[tab] || 0) + 1;
        set({ tabSeenCounts: counts });
      },

      shouldShowTabCoachmark: (tab: string) => {
        const state = get();
        if (!state.globalCompleted) return false;
        const count = state.tabSeenCounts[tab] || 0;
        if (count >= MAX_TAB_EXPOSURES) return false;
        if (state.sessionShownCount >= 1) return false;
        return true;
      },

      shouldShowGlobalTour: () => {
        const state = get();
        if (state.globalCompleted) return false;
        if (localStorage.getItem('venueview_tour_dont_show') === 'true') return false;
        if (state.sessionShownCount >= 1) return false;
        return true;
      },

      markSessionShown: () => {
        set({ 
          sessionShownCount: get().sessionShownCount + 1,
          lastShownAt: Date.now(),
        });
      },

      canShowInSession: () => {
        const state = get();
        return state.sessionShownCount < 1;
      },

      resetAllOnboarding: () => set({
        globalCompleted: false,
        tabSeenCounts: {},
        lastShownAt: null,
        sessionShownCount: 0,
      }),
    }),
    {
      name: 'venuevue-onboarding',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        globalCompleted: state.globalCompleted,
        tabSeenCounts: state.tabSeenCounts,
        lastShownAt: state.lastShownAt,
      }),
    }
  )
);
