import { useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";

const SLOP = 4;

interface Offset {
  x: number;
  y: number;
}

interface PlaneDragHandlers {
  onEnd?: (offset: Offset) => void;
  onMove: (offset: Offset) => void;
  onStart?: () => void;
}

export const usePlaneDrag = (plane: RefObject<HTMLElement | null>, units: number) => {
  const active = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );

  return (event: ReactPointerEvent<HTMLElement>, handlers: PlaneDragHandlers) => {
    const surface = plane.current;

    if (!surface || event.button !== 0 || active.current) {
      return;
    }

    const { clientX, clientY, pointerId } = event;
    const scale = units / surface.offsetWidth;
    const bounds = surface.getBoundingClientRect();
    const ratioX = surface.offsetWidth / bounds.width;
    const ratioY = surface.offsetHeight / bounds.height;
    const controller = new AbortController();
    const { signal } = controller;
    let origin: Offset | null = null;
    let latest: Offset = { x: 0, y: 0 };
    let dragging = false;
    active.current = controller;

    const finish = () => {
      controller.abort();
      active.current = null;

      if (dragging) {
        handlers.onEnd?.(latest);
      }
    };

    window.addEventListener(
      "pointermove",
      (move) => {
        if (move.pointerId !== pointerId || dragging) {
          return;
        }

        if (Math.hypot(move.clientX - clientX, move.clientY - clientY) >= SLOP) {
          dragging = true;
          surface.setPointerCapture(pointerId);
          handlers.onStart?.();
        }
      },
      { signal },
    );
    surface.addEventListener(
      "pointermove",
      (move) => {
        if (move.pointerId !== pointerId || !dragging || move.target !== surface) {
          return;
        }

        origin ??= {
          x: move.offsetX - (move.clientX - clientX) * ratioX,
          y: move.offsetY - (move.clientY - clientY) * ratioY,
        };
        latest = {
          x: (move.offsetX - origin.x) * scale,
          y: (move.offsetY - origin.y) * scale,
        };
        handlers.onMove(latest);
      },
      { signal },
    );
    window.addEventListener("pointerup", finish, { signal });
    window.addEventListener("pointercancel", finish, { signal });
  };
};
