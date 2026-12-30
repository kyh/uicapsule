import { useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

interface UseResizableSidebarOptions {
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
}

const writeWidth = (sidebar: HTMLDivElement | null, width: number) => {
  if (sidebar) {
    sidebar.style.width = `${width}px`;
  }
};

const setDragStyles = (dragging: boolean) => {
  document.body.style.cursor = dragging ? "col-resize" : "";
  document.body.style.userSelect = dragging ? "none" : "";
};

/**
 * Resizes the element behind `sidebarRef` by writing its inline width, so a drag never
 * re-renders React. The handle captures the pointer, so a drag keeps tracking and ends cleanly
 * even when the pointer is released outside the page or frame. The bounds stretch to include
 * `defaultWidth`, so the starting width is never clamped away by `minWidth`/`maxWidth`.
 */
export const useResizableSidebar = ({
  defaultWidth = 240,
  minWidth = 100,
  maxWidth = 300,
}: UseResizableSidebarOptions = {}) => {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const widthRef = useRef<number>(defaultWidth);
  const dragRef = useRef<{ pointerId: number; startWidth: number; startX: number } | null>(null);

  const lowerBound = Math.min(minWidth, defaultWidth);
  const upperBound = Math.max(maxWidth, defaultWidth);

  const applyWidth = (width: number) => {
    widthRef.current = Math.min(Math.max(width, lowerBound), upperBound);
    writeWidth(sidebarRef.current, widthRef.current);
  };

  const endDrag = () => {
    if (dragRef.current) {
      dragRef.current = null;
      setDragStyles(false);
    }
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startWidth: widthRef.current,
      startX: event.clientX,
    };
    setDragStyles(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;

    if (drag?.pointerId !== event.pointerId) {
      return;
    }

    if (event.buttons === 0) {
      endDrag();

      return;
    }

    applyWidth(drag.startWidth + (event.clientX - drag.startX));
  };

  useEffect(() => {
    widthRef.current = defaultWidth;
    writeWidth(sidebarRef.current, defaultWidth);
  }, [defaultWidth]);

  useEffect(() => {
    widthRef.current = Math.min(Math.max(widthRef.current, lowerBound), upperBound);
    writeWidth(sidebarRef.current, widthRef.current);
  }, [lowerBound, upperBound]);

  useEffect(
    () => () => {
      setDragStyles(false);
    },
    [],
  );

  return {
    handleProps: {
      onLostPointerCapture: endDrag,
      onPointerCancel: endDrag,
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
    },
    sidebarRef,
  };
};
