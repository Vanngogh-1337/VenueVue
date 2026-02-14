import { useRef, useState, useEffect } from 'react';

interface StableListItem {
  id: number;
  [key: string]: any;
}

interface StableListState<T extends StableListItem> {
  order: number[];
  byId: Map<number, T>;
  leaving: Set<number>;
}

interface StableListMeta {
  addedIds: number[];
  removedIds: number[];
  updatedIds: number[];
  reshuffleDetected: boolean;
  lastTickAt: string;
  contextKey: string;
}

export function useStableRealtimeList<T extends StableListItem>(
  incoming: T[],
  contextKey: string
) {
  const stateRef = useRef<StableListState<T>>({
    order: [],
    byId: new Map(),
    leaving: new Set(),
  });
  const prevContextKey = useRef(contextKey);
  const [, forceUpdate] = useState(0);
  const metaRef = useRef<StableListMeta>({
    addedIds: [],
    removedIds: [],
    updatedIds: [],
    reshuffleDetected: false,
    lastTickAt: '',
    contextKey,
  });

  useEffect(() => {
    if (prevContextKey.current !== contextKey) {
      // Context changed — reset everything
      stateRef.current = { order: [], byId: new Map(), leaving: new Set() };
      prevContextKey.current = contextKey;
    }

    const state = stateRef.current;
    const incomingIds = new Set(incoming.map(u => u.id));
    const currentOrderSet = new Set(state.order);

    const addedIds: number[] = [];
    const updatedIds: number[] = [];
    const removedIds: number[] = [];

    // Step 1: Update byId for all incoming
    for (const item of incoming) {
      if (state.byId.has(item.id)) {
        updatedIds.push(item.id);
      }
      state.byId.set(item.id, item);
    }

    // Step 2: Add new users to order WITHOUT reshuffling existing
    for (const item of incoming) {
      if (!currentOrderSet.has(item.id)) {
        addedIds.push(item.id);
        state.order.push(item.id);
      }
    }

    // Step 3: Remove users who left
    const toRemove: number[] = [];
    for (const id of state.order) {
      if (!incomingIds.has(id) && !state.leaving.has(id)) {
        toRemove.push(id);
        state.leaving.add(id);
        removedIds.push(id);
      }
    }

    // Remove leaving items after animation delay
    if (toRemove.length > 0) {
      setTimeout(() => {
        const s = stateRef.current;
        for (const id of toRemove) {
          s.leaving.delete(id);
          s.byId.delete(id);
        }
        s.order = s.order.filter(id => !toRemove.includes(id));
        forceUpdate(c => c + 1);
      }, 300);
    }

    metaRef.current = {
      addedIds,
      removedIds,
      updatedIds,
      reshuffleDetected: false,
      lastTickAt: new Date().toISOString(),
      contextKey,
    };

    forceUpdate(c => c + 1);
  }, [incoming, contextKey]);

  const state = stateRef.current;

  // Build stable output list from order + byId
  const stableList: T[] = [];
  for (const id of state.order) {
    const item = state.byId.get(id);
    if (item) {
      stableList.push(item);
    }
  }

  return {
    items: stableList,
    leaving: state.leaving,
    meta: metaRef.current,
  };
}
