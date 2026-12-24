"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { dragSize, keySize } from "./splitter.ts";
import type { SplitterGeometry } from "./splitter.ts";

interface SplitterOptions extends SplitterGeometry {
  readonly size: number;
  readonly label: string;
  /** What is being resized, when one splitter serves several in turn: a drag ends if it changes. */
  readonly subject?: string;
  /** The size a drag or a key landed on: once per drag, when it ends. */
  readonly onResize: (size: number) => void;
  /** Every size a drag passes through. Write it straight to the element, not to state. */
  readonly onDrag: (size: number) => void;
  /** Closes the panel: on Enter, and on a drag past half the minimum, with the size it started at. */
  readonly onCollapse?: (restore: number) => void;
  readonly onDraggingChange?: (dragging: boolean) => void;
  /** The size a drag starts from, when the rendered size can differ from `size`. */
  readonly measure?: (handle: HTMLElement) => number;
}

/**
 * ARIA's window splitter on any element: pointer capture for the drag, arrow keys to resize,
 * Enter to collapse, and the separator role and values. Spread `props` on the handle. A drag
 * renders React twice, when it starts and when it ends; the sizes between go through `onDrag`.
 */
export const useSplitter = ({
  size,
  label,
  subject,
  onResize,
  onDrag,
  onCollapse,
  onDraggingChange,
  measure,
  ...geometry
}: SplitterOptions) => {
  const drag = useRef<{
    readonly from: number;
    readonly pointer: number;
    readonly subject: string | undefined;
    landed: number | null;
  } | null>(null);

  const [dragging, setDragging] = useState(false);

  const pointerOf = (event: PointerEvent<HTMLElement>) =>
    geometry.axis === "x" ? event.clientX : event.clientY;

  const endDrag = () => {
    drag.current = null;
    setDragging(false);
    onDraggingChange?.(false);
  };

  const abandonDrag = (handle: HTMLElement) => {
    endDrag();
    handle.setAttribute("aria-valuenow", String(Math.round(size)));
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
    onLostPointerCapture: (event: PointerEvent<HTMLElement>) => {
      const ended = drag.current;

      if (!ended) {
        return;
      }

      if (ended.subject !== subject) {
        abandonDrag(event.currentTarget);

        return;
      }

      endDrag();

      if (ended.landed !== null) {
        onResize(ended.landed);
      }
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) {
        return;
      }

      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      const from = measure ? measure(event.currentTarget) : size;

      drag.current = { from, landed: null, pointer: pointerOf(event), subject };
      setDragging(true);
      onDraggingChange?.(true);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const { current } = drag;

      if (!current) {
        return;
      }

      if (current.subject !== subject) {
        abandonDrag(event.currentTarget);

        return;
      }

      const next = dragSize(
        geometry,
        current.from,
        pointerOf(event) - current.pointer,
        onCollapse !== undefined,
      );

      if (next.type === "collapse") {
        endDrag();
        onCollapse?.(current.from);

        return;
      }

      if (next.size !== (current.landed ?? current.from)) {
        current.landed = next.size;
        event.currentTarget.setAttribute("aria-valuenow", String(next.size));
        onDrag(next.size);
      }
    },
    role: "separator",
    tabIndex: 0,
  } as const;

  return { dragging, props };
};
