import { useSyncExternalStore, useCallback } from 'react';

/**
 * External selection store powered by `useSyncExternalStore`.
 * Each row subscribes only to its own `isSelected` boolean, avoiding
 * full-list re-renders when toggling or range-selecting items.
 */
export function createSelectionStore() {
  let selectedSet = new Set();
  let anchorUid = null;
  let version = 0;
  const listeners = new Set();

  const emit = () => {
    version += 1;
    for (const listener of listeners) {
      listener();
    }
  };

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  return {
    subscribe,
    getVersion: () => version,
    isSelected: (uid) => selectedSet.has(uid),
    getSelectedUids: () => Array.from(selectedSet),
    getSelectedCount: () => selectedSet.size,
    getAnchorUid: () => anchorUid,

    selectOnly(uid) {
      if (!uid) return;
      selectedSet = new Set([uid]);
      anchorUid = uid;
      emit();
    },

    toggle(uid) {
      if (!uid) return;
      const next = new Set(selectedSet);
      if (next.has(uid)) {
        next.delete(uid);
      } else {
        next.add(uid);
        anchorUid = uid;
      }
      selectedSet = next;
      emit();
    },

    selectRange(targetUid, orderedUids = []) {
      if (!targetUid) return;
      if (!anchorUid || !orderedUids.includes(anchorUid)) {
        this.selectOnly(targetUid);
        return;
      }
      const startIdx = orderedUids.indexOf(anchorUid);
      const endIdx = orderedUids.indexOf(targetUid);
      if (startIdx === -1 || endIdx === -1) {
        this.selectOnly(targetUid);
        return;
      }
      const [lo, hi] = startIdx <= endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
      selectedSet = new Set(orderedUids.slice(lo, hi + 1));
      emit();
    },

    selectAll(orderedUids = []) {
      selectedSet = new Set(orderedUids.filter(Boolean));
      if (orderedUids.length > 0 && !anchorUid) {
        anchorUid = orderedUids[0];
      }
      emit();
    },

    prune(validUids = []) {
      const valid = new Set(validUids);
      let changed = false;
      const next = new Set();
      for (const uid of selectedSet) {
        if (valid.has(uid)) {
          next.add(uid);
        } else {
          changed = true;
        }
      }
      if (changed) {
        selectedSet = next;
        if (anchorUid && !valid.has(anchorUid)) anchorUid = null;
        emit();
      }
    },

    clear() {
      if (selectedSet.size === 0 && anchorUid === null) return;
      selectedSet = new Set();
      anchorUid = null;
      emit();
    }
  };
}

/**
 * Granular hook: only re-renders the component when THIS `uid`'s selection state changes.
 */
export function useIsItemSelected(store, uid) {
  const getSnapshot = useCallback(() => (store && uid ? store.isSelected(uid) : false), [store, uid]);
  const subscribe = useCallback(
    (cb) => (store ? store.subscribe(cb) : () => {}),
    [store]
  );
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/**
 * Summary hook for toolbars/action bars (count + selected uids).
 */
export function useSelectionCount(store) {
  const getSnapshot = useCallback(() => (store ? store.getSelectedCount() : 0), [store]);
  const subscribe = useCallback(
    (cb) => (store ? store.subscribe(cb) : () => {}),
    [store]
  );
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
