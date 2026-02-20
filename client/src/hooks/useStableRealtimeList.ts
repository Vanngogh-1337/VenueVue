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
  const prevIncomingRef = useRef<string>('');
  const [, forceUpdate] = useState(0);
  const metaRef = useRef<StableListMeta>({
    addedIds: [],
    removedIds: [],
    updatedIds: [],
    reshuffleDetected: false,
    lastTickAt: '',
    contextKey,
  });

  const incomingJson = JSON.stringify(incoming);
  const incomingChanged = incomingJson !== prevIncomingRef.current;

  useEffect(() => {
    if (!incomingChanged && prevContextKey.current === contextKey) return;
    prevIncomingRef.current = incomingJson;

    if (prevContextKey.current !== contextKey) {
      stateRef.current = { order: [], byId: new Map(), leaving: new Set() };
      prevContextKey.current = contextKey;
    }

    const state = stateRef.current;
    const incomingIds = new Set(incoming.map(u => u.id));
    const currentOrderSet = new Set(state.order);

    const addedIds: number[] = [];
    const updatedIds: number[] = [];
    const removedIds: number[] = [];

    for (const item of incoming) {
      if (state.byId.has(item.id)) {
        updatedIds.push(item.id);
      }
      state.byId.set(item.id, item);
    }

    const newIds: number[] = [];
    for (const item of incoming) {
      if (!currentOrderSet.has(item.id)) {
        addedIds.push(item.id);
        newIds.push(item.id);
      }
    }

    if (newIds.length > 0) {
      const boostedEnd = findBoostedEnd(state.order, state.byId);
      state.order.splice(boostedEnd, 0, ...newIds);
    }

    const toRemove: number[] = [];
    for (const id of state.order) {
      if (!incomingIds.has(id) && !state.leaving.has(id)) {
        toRemove.push(id);
        state.leaving.add(id);
        removedIds.push(id);
      }
    }

    if (toRemove.length > 0) {
      setTimeout(() => {
        const s = stateRef.current;
        for (const id of toRemove) {
          s.leaving.delete(id);
          s.byId.delete(id);
        }
        s.order = s.order.filter(id => !toRemove.includes(id));
        forceUpdate(c => c + 1);
      }, 500);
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
  });

  const state = stateRef.current;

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

function findBoostedEnd<T extends StableListItem>(order: number[], byId: Map<number, T>): number {
  let lastBoostedIdx = -1;
  for (let i = 0; i < order.length; i++) {
    const item = byId.get(order[i]);
    if (item && (item.boost_active || item.boosted)) {
      lastBoostedIdx = i;
    }
  }
  return lastBoostedIdx + 1;
}
