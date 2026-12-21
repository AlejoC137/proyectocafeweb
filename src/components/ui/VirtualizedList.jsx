import { useState, useRef, useEffect, useCallback, useMemo } from 'react';

/**
 * Windowed Virtualized List (inspired by Spotify Desktop's custom virtualizer).
 * Supports `totalCount`, `getItems(start, end)`, `overscan`, `scrollToIndex`,
 * ARIA grid attributes (`aria-rowcount`, `aria-colcount`, `aria-label`),
 * and unified keyboard navigation (`Enter`, `Shift+Enter`, `Backspace`/`Delete`, `ArrowUp`/`ArrowDown`).
 */
export default function VirtualizedList({
  totalCount = 0,
  getItems,
  itemHeight = 58,
  overscan = 6,
  maxHeight = 560,
  scrollToIndex = null,
  ariaLabel = 'Lista de elementos',
  colCount = 4,
  onRowOpen,
  onRowPrimaryAction,
  onDeleteSelected,
  onSelectAll,
  onKeyDown: externalOnKeyDown,
  renderItem,
  getItemKey,
  className = ''
}) {
  const containerRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(maxHeight);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  // Measure viewport height
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const h = el.clientHeight || maxHeight;
      setViewportHeight(h);
    };
    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [maxHeight]);

  // Programmatic scrollToIndex
  useEffect(() => {
    if (scrollToIndex === null || scrollToIndex === undefined || scrollToIndex < 0) return;
    const el = containerRef.current;
    if (!el) return;
    const targetTop = scrollToIndex * itemHeight;
    const targetBottom = targetTop + itemHeight;
    if (targetTop < el.scrollTop) {
      el.scrollTop = targetTop;
    } else if (targetBottom > el.scrollTop + el.clientHeight) {
      el.scrollTop = targetBottom - el.clientHeight;
    }
    setFocusedIndex(scrollToIndex);
  }, [scrollToIndex, itemHeight]);

  const handleScroll = useCallback((e) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const { startIndex, topSpacerHeight, bottomSpacerHeight, visibleItems } = useMemo(() => {
    if (totalCount <= 0) {
      return {
        startIndex: 0,
        endIndex: -1,
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
        visibleItems: []
      };
    }

    const rawStart = Math.floor(scrollTop / itemHeight) - overscan;
    const rawEnd = Math.ceil((scrollTop + viewportHeight) / itemHeight) + overscan;
    const start = Math.max(0, rawStart);
    const end = Math.min(totalCount - 1, rawEnd);

    const items = typeof getItems === 'function' ? getItems(start, end) : [];
    const topH = start * itemHeight;
    const bottomH = Math.max(0, (totalCount - 1 - end) * itemHeight);

    return {
      startIndex: start,
      endIndex: end,
      topSpacerHeight: topH,
      bottomSpacerHeight: bottomH,
      visibleItems: items
    };
  }, [totalCount, scrollTop, viewportHeight, itemHeight, overscan, getItems]);

  const handleKeyDown = useCallback(
    (e) => {
      if (externalOnKeyDown) {
        externalOnKeyDown(e);
        if (e.defaultPrevented) return;
      }

      if (totalCount === 0) return;

      const isMod = e.ctrlKey || e.metaKey;
      if (isMod && e.key.toLowerCase() === 'a' && onSelectAll) {
        e.preventDefault();
        onSelectAll();
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        if (onDeleteSelected) {
          e.preventDefault();
          onDeleteSelected();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = Math.min(totalCount - 1, focusedIndex < 0 ? 0 : focusedIndex + 1);
        setFocusedIndex(next);
        const el = containerRef.current;
        if (el) {
          const bottom = (next + 1) * itemHeight;
          if (bottom > el.scrollTop + el.clientHeight) {
            el.scrollTop = bottom - el.clientHeight;
          }
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = Math.max(0, focusedIndex <= 0 ? 0 : focusedIndex - 1);
        setFocusedIndex(prev);
        const el = containerRef.current;
        if (el) {
          const top = prev * itemHeight;
          if (top < el.scrollTop) {
            el.scrollTop = top;
          }
        }
        return;
      }

      if (e.key === 'Enter' && focusedIndex >= 0 && focusedIndex < totalCount) {
        e.preventDefault();
        const item = getItems(focusedIndex, focusedIndex)?.[0];
        if (!item) return;
        if (e.shiftKey) {
          onRowPrimaryAction?.(item, focusedIndex);
        } else {
          onRowOpen?.(item, focusedIndex);
        }
      }
    },
    [
      externalOnKeyDown,
      totalCount,
      focusedIndex,
      itemHeight,
      getItems,
      onRowOpen,
      onRowPrimaryAction,
      onDeleteSelected,
      onSelectAll
    ]
  );

  return (
    <div
      ref={containerRef}
      role="grid"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-rowcount={totalCount}
      aria-colcount={colCount}
      onScroll={handleScroll}
      onKeyDown={handleKeyDown}
      style={{ maxHeight }}
      className={`overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-[#0f4369] ${className}`}
    >
      {topSpacerHeight > 0 && <div style={{ height: topSpacerHeight }} aria-hidden="true" />}

      {visibleItems.map((item, offset) => {
        const index = startIndex + offset;
        const key = getItemKey ? getItemKey(item, index) : item?.uid || item?.id || index;
        const isFocused = index === focusedIndex;
        return (
          <div
            key={key}
            role="row"
            aria-rowindex={index + 1}
            data-focused={isFocused ? 'true' : 'false'}
            onMouseDown={() => setFocusedIndex(index)}
            className={isFocused ? 'ring-2 ring-inset ring-[#0f4369]' : ''}
          >
            {renderItem(item, index, { isFocused })}
          </div>
        );
      })}

      {bottomSpacerHeight > 0 && <div style={{ height: bottomSpacerHeight }} aria-hidden="true" />}
    </div>
  );
}
