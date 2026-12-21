/**
 * Dual-identity helpers for list items (inspired by Spotify Desktop xpui.spa).
 * Separates resource identity (`id` / `uri`) from list-instance identity (`uid`)
 * so duplicate occurrences in playlists/lists can be selected, reordered, and removed safely.
 */

let uidCounter = 0;

export function generateListUid(prefix = 'uid') {
  uidCounter += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}_${uidCounter}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function buildEntityUri(type, id) {
  return `md:${type}:${String(id ?? '')}`;
}

/**
 * Normalizes a raw item into `{ id, uri, uid, type, data }`.
 */
export function resolveListItem(raw, { type = 'track', contextId = '' } = {}) {
  if (!raw) return null;
  if (typeof raw === 'string' || typeof raw === 'number') {
    const id = String(raw);
    return {
      id,
      uri: buildEntityUri(type, id),
      uid: generateListUid(contextId ? `${type}_${contextId}` : type),
      type,
      data: null
    };
  }
  const id = String(raw.id ?? raw.trackId ?? raw.uri ?? '');
  const resolvedType = raw.type || type;
  return {
    id,
    uri: raw.uri || buildEntityUri(resolvedType, id),
    uid: raw.uid || generateListUid(contextId ? `${resolvedType}_${contextId}` : resolvedType),
    type: resolvedType,
    data: raw.data ?? (raw.title ? raw : null)
  };
}

/**
 * Reconciles a playlist's `trackIds: string[]` with optional persisted `trackItems`
 * so existing `uid`s are preserved across renders/reorders while staying 100% compatible
 * with backends that only store `trackIds`.
 */
export function reconcilePlaylistItems(playlistId, trackIds = [], existingItems = []) {
  const ids = Array.isArray(trackIds) ? trackIds : [];
  const poolById = new Map();

  for (const item of existingItems || []) {
    if (!item || !item.id || !item.uid) continue;
    if (!poolById.has(item.id)) poolById.set(item.id, []);
    poolById.get(item.id).push(item.uid);
  }

  return ids.map((id) => {
    const strId = String(id);
    const pool = poolById.get(strId);
    const reusedUid = pool && pool.length > 0 ? pool.shift() : null;
    return {
      id: strId,
      uri: buildEntityUri('track', strId),
      uid: reusedUid || generateListUid(`pl_${playlistId || 'list'}`),
      type: 'track'
    };
  });
}
