import { useRef, useCallback, useMemo } from 'react';

interface InteractionLockState<T> {
  frozen: boolean;
  frozenItems: T[];
  pendingItems: T[];
}

export function useInteractionLock<T>(liveItems: T[], isLocked: boolean) {
  const stateRef = useRef<InteractionLockState<T>>({
    frozen: false,
    frozenItems: [],
    pendingItems: [],
  });

  const state = stateRef.current;

  if (isLocked && !state.frozen) {
    state.frozen = true;
    state.frozenItems = liveItems;
    state.pendingItems = liveItems;
  }

  if (isLocked) {
    state.pendingItems = liveItems;
  }

  if (!isLocked && state.frozen) {
    state.frozen = false;
    state.frozenItems = [];
    state.pendingItems = [];
  }

  const displayItems = isLocked ? state.frozenItems : liveItems;

  return {
    displayItems,
    hasPendingUpdates: isLocked && JSON.stringify(state.pendingItems) !== JSON.stringify(state.frozenItems),
  };
}
