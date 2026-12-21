import { useState, useRef, useCallback, useEffect } from 'react';
import {
  DROP_POSITION,
  buildDragPayload,
  writeDragDataTransfer,
  readDragDataTransfer,
  getActiveDragPayload,
  clearActiveDragPayload,
  computeDropPosition,
  resolveDropEffect
} from './dndProtocol';

/**
 * Creates a Neo-Brutalist offscreen drag badge (`preview.current`) so multi-item
 * drags show a crisp label ("3 canciones") instead of a blurry full-row ghost.
 */
function createDragPreviewBadge(labelText) {
  if (typeof document === 'undefined') return null;
  const el = document.createElement('div');
  el.textContent = labelText;
  el.style.position = 'fixed';
  el.style.top = '-9999px';
  el.style.left = '-9999px';
  el.style.zIndex = '9999';
  el.style.padding = '6px 12px';
  el.style.background = '#ffdc73';
  el.style.color = '#1c1c19';
  el.style.border = '2px solid #1c1c19';
  el.style.boxShadow = '3px 3px 0 0 #1c1c19';
  el.style.fontFamily = 'inherit';
  el.style.fontSize = '12px';
  el.style.fontWeight = '900';
  el.style.textTransform = 'uppercase';
  el.style.letterSpacing = '0.05em';
  el.style.pointerEvents = 'none';
  document.body.appendChild(el);
  return el;
}

/**
 * Hook for an item that can be dragged (mouse + keyboard handle) and/or act as a drop target.
 */
export function useAccessibleDndItem({
  item,
  getDragItems,
  dragLabelText,
  contextUri = '',
  canDrag = true,
  allowedMimeTypesByDropPosition = {},
  reorderDirection = 'vertical',
  longDragOverMs = 550,
  onLongDragOver,
  onDropPayload,
  onKeyboardMove
}) {
  const [dropPosition, setDropPosition] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isKeyboardDragging, setIsKeyboardDragging] = useState(false);
  const [isLongDragActive, setIsLongDragActive] = useState(false);

  const rowRef = useRef(null);
  const previewElRef = useRef(null);
  const longDragTimerRef = useRef(null);
  const lastDropPosRef = useRef(null);

  const clearLongDragTimer = useCallback(() => {
    if (longDragTimerRef.current) {
      clearTimeout(longDragTimerRef.current);
      longDragTimerRef.current = null;
    }
    setIsLongDragActive(false);
  }, []);

  useEffect(() => {
    return () => {
      clearLongDragTimer();
      if (previewElRef.current?.parentNode) {
        previewElRef.current.parentNode.removeChild(previewElRef.current);
      }
    };
  }, [clearLongDragTimer]);

  const handleDragStart = useCallback(
    (e) => {
      if (!canDrag) {
        e.preventDefault();
        return;
      }
      const items = typeof getDragItems === 'function' ? getDragItems(item) : [item];
      const payload = buildDragPayload({
        items,
        dragLabelText:
          typeof dragLabelText === 'function' ? dragLabelText(items) : dragLabelText,
        contextUri
      });

      writeDragDataTransfer(e.dataTransfer, payload, e);
      setIsDragging(true);

      // Custom drag preview positioned relative to cursor using getBoundingClientRect()
      if (e.dataTransfer && typeof e.dataTransfer.setDragImage === 'function') {
        const badge = createDragPreviewBadge(payload.dragLabelText);
        if (badge) {
          previewElRef.current = badge;
          const rect = badge.getBoundingClientRect();
          e.dataTransfer.setDragImage(badge, Math.round(rect.width * 0.2), Math.round(rect.height * 0.5));
          requestAnimationFrame(() => {
            if (previewElRef.current?.parentNode) {
              previewElRef.current.parentNode.removeChild(previewElRef.current);
              previewElRef.current = null;
            }
          });
        }
      }
    },
    [canDrag, getDragItems, item, dragLabelText, contextUri]
  );

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    setDropPosition(null);
    lastDropPosRef.current = null;
    clearLongDragTimer();
    clearActiveDragPayload();
  }, [clearLongDragTimer]);

  const handleDragOver = useCallback(
    (e) => {
      const payload = getActiveDragPayload() || readDragDataTransfer(e.dataTransfer);
      if (!payload) return;

      const el = rowRef.current || e.currentTarget;
      const rect = el.getBoundingClientRect();
      const pos = computeDropPosition(
        e,
        rect,
        allowedMimeTypesByDropPosition,
        payload,
        reorderDirection
      );

      if (!pos) {
        if (lastDropPosRef.current !== null) {
          lastDropPosRef.current = null;
          setDropPosition(null);
          clearLongDragTimer();
        }
        return;
      }

      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = resolveDropEffect(e, pos === DROP_POSITION.ON ? 'copy' : 'move');
      }

      if (lastDropPosRef.current !== pos) {
        lastDropPosRef.current = pos;
        setDropPosition(pos);
        clearLongDragTimer();

        if (pos === DROP_POSITION.ON && typeof onLongDragOver === 'function') {
          longDragTimerRef.current = setTimeout(() => {
            setIsLongDragActive(true);
            onLongDragOver(payload, item);
          }, longDragOverMs);
        }
      }
    },
    [allowedMimeTypesByDropPosition, reorderDirection, clearLongDragTimer, onLongDragOver, longDragOverMs, item]
  );

  const handleDragLeave = useCallback(
    (e) => {
      const el = rowRef.current || e.currentTarget;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      lastDropPosRef.current = null;
      setDropPosition(null);
      clearLongDragTimer();
    },
    [clearLongDragTimer]
  );

  const handleDrop = useCallback(
    (e) => {
      const payload = readDragDataTransfer(e.dataTransfer) || getActiveDragPayload();
      const el = rowRef.current || e.currentTarget;
      const rect = el.getBoundingClientRect();
      const pos =
        computeDropPosition(e, rect, allowedMimeTypesByDropPosition, payload, reorderDirection) ||
        lastDropPosRef.current;

      lastDropPosRef.current = null;
      setDropPosition(null);
      clearLongDragTimer();
      clearActiveDragPayload();

      if (!payload || !pos) return;
      e.preventDefault();
      e.stopPropagation();

      onDropPayload?.({
        payload,
        position: pos,
        targetItem: item,
        dropEffect: resolveDropEffect(e, pos === DROP_POSITION.ON ? 'copy' : 'move')
      });
    },
    [allowedMimeTypesByDropPosition, reorderDirection, clearLongDragTimer, onDropPayload, item]
  );

  // Accessible keyboard drag handle (`dragButtonProps`, mirroring @react-aria/dnd)
  const dragButtonProps = {
    role: 'button',
    tabIndex: canDrag ? 0 : -1,
    'aria-roledescription': 'control de reordenamiento',
    'aria-pressed': isKeyboardDragging,
    'aria-disabled': !canDrag,
    onClick: (e) => e.stopPropagation(),
    onKeyDown: (e) => {
      if (!canDrag) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        setIsKeyboardDragging((prev) => !prev);
        return;
      }
      if (!isKeyboardDragging) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsKeyboardDragging(false);
        return;
      }

      const movePrevKey = reorderDirection === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
      const moveNextKey = reorderDirection === 'horizontal' ? 'ArrowRight' : 'ArrowDown';

      if (e.key === movePrevKey) {
        e.preventDefault();
        e.stopPropagation();
        onKeyboardMove?.(item, 'prev');
      } else if (e.key === moveNextKey) {
        e.preventDefault();
        e.stopPropagation();
        onKeyboardMove?.(item, 'next');
      }
    },
    onBlur: () => {
      if (isKeyboardDragging) setIsKeyboardDragging(false);
    }
  };

  return {
    rowRef,
    isDragging,
    isKeyboardDragging,
    dropPosition,
    isLongDragActive,
    dragProps: {
      draggable: canDrag,
      onDragStart: handleDragStart,
      onDragEnd: handleDragEnd
    },
    dropProps: {
      onDragOver: handleDragOver,
      onDragLeave: handleDragLeave,
      onDrop: handleDrop
    },
    dragButtonProps
  };
}
