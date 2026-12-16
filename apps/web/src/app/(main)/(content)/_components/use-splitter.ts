"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

export interface SplitterBounds {
  readonly min: number;
  readonly max: number;
}

/**
 * How a splitter maps pointer travel and keys onto the size it controls. `axis` is the pointer
 * axis it drags along; `sign` is +1 when moving along that axis grows the size; `scale` is 2 for a
 * centred box, which grows on both sides at once.
 */
export interface SplitterGeometry extends SplitterBounds {
  readonly axis: "x" | "y";
  readonly sign: 1 | -1;
  readonly scale?: number;
  readonly keys: { readonly grow: string; readonly shrink: string; readonly step: number };
}

export const clampSize = ({ min, max }: SplitterBounds, size: number) =>
  Math.round(Math.min(max, Math.max(min, size)));

/**
 * Where a drag lands: the clamped size, or `collapse` once it is dragged past half the minimum
 * of a splitter that can collapse.
 */
export const dragSize = (
  geometry: SplitterGeometry,
  from: number,
  travel: number,
  collapsible: boolean,
) => {
  const raw = from + geometry.sign * (geometry.scale ?? 1) * travel;

  if (collapsible && raw < geometry.min / 2) {
    return { type: "collapse" } as const;
  }

  return { size: clampSize(geometry, raw), type: "resize" } as const;
};

/** The size a key moves to, or `null` for a key the splitter doesn't handle. */
export const keySize = (geometry: SplitterGeometry, size: number, key: string) => {
  const { grow, shrink, step } = geometry.keys;
  const scaled = step * (geometry.scale ?? 1);

  if (key === grow) {
    return clampSize(geometry, size + scaled);
  }

  if (key === shrink) {
    return clampSize(geometry, size - scaled);
  }

  return null;
};

interface SplitterOptions extends SplitterGeometry {
  readonly size: number;
  readonly label: string;
  readonly onResize: (size: number) => void;
  /** Closes the panel: on Enter, and on a drag past half the minimum, with the size it started at. */
  readonly onCollapse?: (restore: number) => void;
  readonly onDraggingChange?: (dragging: boolean) => void;
  /** The size a drag starts from, when the rendered size can differ from `size`. */
  readonly measure?: (handle: HTMLElement) => number;
}

/**
 * ARIA's window splitter on any element: pointer capture for the drag, arrow keys to resize,
 * Enter to collapse, and the separator role and values. Spread `props` on the handle.
 */
export const useSplitter = ({
  size,
  label,
  onResize,
  onCollapse,
  onDraggingChange,
  measure,
  ...geometry
}: SplitterOptions) => {
  const start = useRef<{ pointer: number; size: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const pointerOf = (event: PointerEvent<HTMLElement>) =>
    geometry.axis === "x" ? event.clientX : event.clientY;

  const endDrag = () => {
    start.current = null;
    setDragging(false);
    onDraggingChange?.(false);
  };

  const props = {
    "aria-label": label,
    "aria-orientation": geometry.axis === "x" ? "vertical" : "horizontal",
    "aria-valuemax": geometry.max,
    "aria-valuemin": geometry.min,
    "aria-valuenow": Math.round(size),
    "data-dragging": dragging || undefined,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Enter" && onCollapse) {
        event.preventDefault();
        onCollapse(size);

        return;
      }

      const next = keySize(geometry, size, event.key);

      if (next !== null) {
        event.preventDefault();
        onResize(next);
      }
    },
    onLostPointerCapture: endDrag,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) {
        return;
      }

      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = {
        pointer: pointerOf(event),
        size: measure ? measure(event.currentTarget) : size,
      };
      setDragging(true);
      onDraggingChange?.(true);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const from = start.current;

      if (!from) {
        return;
      }

      const next = dragSize(
        geometry,
        from.size,
        pointerOf(event) - from.pointer,
        onCollapse !== undefined,
      );

      if (next.type === "collapse") {
        endDrag();
        onCollapse?.(from.size);

        return;
      }

      onResize(next.size);
    },
    role: "separator",
    tabIndex: 0,
  } as const;

  return { dragging, props };
};
