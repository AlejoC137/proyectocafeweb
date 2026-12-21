/**
 * Typed Drag & Drop Protocol (inspired by Spotify Desktop xpui.spa / @react-aria/dnd).
 */

export const MD_MIME = {
  TRACKS: 'text/x-md-tracks',
  ALBUMS: 'text/x-md-albums',
  ARTISTS: 'text/x-md-artists',
  PLAYLISTS: 'text/x-md-playlists',
  FOLDERS: 'text/x-md-folders',
  UIDS: 'text/x-md-uids',
  TASKS: 'text/x-md-tasks',
  BLOCKS: 'text/x-md-blocks'
};

export const DROP_POSITION = {
  BEFORE: 'BEFORE',
  AFTER: 'AFTER',
  ON: 'ON'
};

const PAYLOAD_MIME = 'application/x-md-dnd-payload+json';

// Browsers hide `dataTransfer.getData()` during `dragover` for security;
// keeping an in-memory reference for the active internal drag lets targets
// validate `allowedMimeTypesByDropPosition` and `contextUri` synchronously.
let activeDragPayload = null;

export function getActiveDragPayload() {
  return activeDragPayload;
}

export function setActiveDragPayload(payload) {
  activeDragPayload = payload || null;
}

export function clearActiveDragPayload() {
  activeDragPayload = null;
}

/**
 * Builds a typed drag payload matching `{ itemIds, itemUris, itemMimeTypes, dragLabelText, contextUri }`.
 */
export function buildDragPayload({ items = [], dragLabelText = '', contextUri = '' }) {
  const normalized = items.filter(Boolean);
  const itemIds = normalized.map((i) => i.uid || i.id);
  const itemUris = normalized.map((i) => i.uri || `md:${i.type || 'track'}:${i.id}`);
  const itemMimeTypes = Array.from(
    new Set(
      normalized.map((i) => {
        if (i.mimeType) return i.mimeType;
        if (i.type === 'playlist') return MD_MIME.PLAYLISTS;
        if (i.type === 'album') return MD_MIME.ALBUMS;
        if (i.type === 'task') return MD_MIME.TASKS;
        if (i.type === 'block') return MD_MIME.BLOCKS;
        return MD_MIME.TRACKS;
      })
    )
  );

  return {
    itemIds,
    itemUris,
    itemMimeTypes,
    rawIds: normalized.map((i) => i.id),
    dragLabelText: dragLabelText || `${normalized.length} ${normalized.length === 1 ? 'elemento' : 'elementos'}`,
    contextUri
  };
}

/**
 * Translates keyboard modifiers to HTML5 `dropEffect` / `effectAllowed`.
 */
export function resolveDropEffect(event, defaultEffect = 'move') {
  if (!event) return defaultEffect;
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || '');
  const copyModifier = isMac ? event.altKey : event.ctrlKey;
  if (copyModifier) return 'copy';
  if (event.shiftKey && event.altKey) return 'link';
  return defaultEffect;
}

export function writeDragDataTransfer(dataTransfer, payload, event) {
  setActiveDragPayload(payload);
  if (!dataTransfer) return;

  try {
    dataTransfer.effectAllowed = 'copyMove';
    dataTransfer.setData(PAYLOAD_MIME, JSON.stringify(payload));
    dataTransfer.setData(MD_MIME.UIDS, JSON.stringify(payload.itemIds));
    for (const mime of payload.itemMimeTypes) {
      dataTransfer.setData(mime, JSON.stringify(payload.itemUris));
    }
    dataTransfer.setData('text/plain', payload.dragLabelText || payload.itemUris.join('\n'));
    if (event) {
      dataTransfer.dropEffect = resolveDropEffect(event);
    }
  } catch {
    // Ignore restricted dataTransfer environments
  }
}

export function readDragDataTransfer(dataTransfer) {
  if (dataTransfer) {
    try {
      const raw = dataTransfer.getData(PAYLOAD_MIME);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.itemIds)) return parsed;
      }
    } catch {
      // Fall back to in-memory payload
    }
  }
  return activeDragPayload;
}

export function hasMatchingMime(allowedMimes = [], payload) {
  if (!allowedMimes || allowedMimes.length === 0) return false;
  if (!payload || !Array.isArray(payload.itemMimeTypes)) return false;
  return payload.itemMimeTypes.some((m) => allowedMimes.includes(m));
}

/**
 * Computes `BEFORE` | `AFTER` | `ON` based on pointer coordinates, element bounds,
 * `allowedMimeTypesByDropPosition`, and `reorderDirection` ('vertical' | 'horizontal').
 */
export function computeDropPosition(
  event,
  rect,
  allowedMimeTypesByDropPosition = {},
  payload = null,
  reorderDirection = 'vertical'
) {
  if (!event || !rect) return null;

  const canBefore = hasMatchingMime(allowedMimeTypesByDropPosition[DROP_POSITION.BEFORE], payload);
  const canAfter = hasMatchingMime(allowedMimeTypesByDropPosition[DROP_POSITION.AFTER], payload);
  const canOn = hasMatchingMime(allowedMimeTypesByDropPosition[DROP_POSITION.ON], payload);

  if (!canBefore && !canAfter && !canOn) return null;
  if (canOn && !canBefore && !canAfter) return DROP_POSITION.ON;

  const ratio =
    reorderDirection === 'horizontal'
      ? (event.clientX - rect.left) / Math.max(1, rect.width)
      : (event.clientY - rect.top) / Math.max(1, rect.height);

  if (canOn) {
    if (ratio < 0.25 && canBefore) return DROP_POSITION.BEFORE;
    if (ratio > 0.75 && canAfter) return DROP_POSITION.AFTER;
    return DROP_POSITION.ON;
  }

  if (ratio < 0.5) {
    return canBefore ? DROP_POSITION.BEFORE : DROP_POSITION.AFTER;
  }
  return canAfter ? DROP_POSITION.AFTER : DROP_POSITION.BEFORE;
}
