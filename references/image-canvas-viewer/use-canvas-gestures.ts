import { useEffect, useEffectEvent, useRef } from "react";
import type { PointerEvent, RefObject } from "react";

import { panLimit, rubber, unrubber, zoomAbout, zoomRange } from "./canvas-math";
import type { Geometry, Placement, Point } from "./canvas-math";
import type { CanvasMotion } from "./use-canvas-motion";

const TAP_SLOP = 5;
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_SLOP = 28;
const VELOCITY_WINDOW_MS = 90;
const PAN_REACH = 0.4;
const ZOOM_REACH = 0.9;
const LINE_HEIGHT = 16;

export type WheelAction = "pan" | "zoom";

interface Sample extends Point {
  time: number;
}

interface Tap extends Point {
  time: number;
}

interface Grip {
  distance: number;
  free: Placement;
  middle: Point;
}

const describeGrip = (points: readonly Point[]) => {
  const [first = { x: 0, y: 0 }, second = first] = points;

  return {
    distance: Math.max(24, Math.hypot(second.x - first.x, second.y - first.y)),
    middle: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
  };
};

const readVelocity = (samples: readonly Sample[], now: number) => {
  const recent = samples.filter(({ time }) => now - time < VELOCITY_WINDOW_MS);
  const first = recent.at(0);
  const last = recent.at(-1);

  if (!first || !last || last.time - first.time < 8) {
    return { x: 0, y: 0 };
  }

  const seconds = (last.time - first.time) / 1000;

  return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
};

interface SafariGestureEvent extends Event {
  clientX: number;
  clientY: number;
  scale: number;
}

const isSafariGesture = (event: Event): event is SafariGestureEvent =>
  "scale" in event && "clientX" in event;

const wheelPixels = (event: WheelEvent, viewHeight: number) => {
  const unit = [1, LINE_HEIGHT, viewHeight][event.deltaMode] ?? 1;

  return { x: event.deltaX * unit, y: event.deltaY * unit };
};

interface CanvasGestureOptions {
  geometry: Geometry;
  motion: CanvasMotion;
  onDoubleTap: (point: Point) => void;
  onDraggingChange: (dragging: boolean) => void;
  onTouch: () => void;
  surface: RefObject<HTMLDivElement | null>;
  wheelAction: WheelAction;
  wheelSensitivity: number;
}

/** Drag, fling, pinch, double tap and wheel for the canvas surface. */
export const useCanvasGestures = ({
  geometry,
  motion,
  onDoubleTap,
  onDraggingChange,
  onTouch,
  surface,
  wheelAction,
  wheelSensitivity,
}: CanvasGestureOptions) => {
  const pointers = useRef(new Map<number, Point>());
  const grip = useRef<Grip | null>(null);
  const samples = useRef<Sample[]>([]);
  const lastTap = useRef<Tap | null>(null);
  const travelled = useRef(false);
  const safariZoom = useRef(1);

  const toCanvas = (event: { clientX: number; clientY: number }) => {
    const box = surface.current?.getBoundingClientRect();

    if (!box) {
      return { x: 0, y: 0 };
    }

    const zoom = box.width / geometry.viewWidth;

    return {
      x: (event.clientX - box.left - box.width / 2) / zoom,
      y: (event.clientY - box.top - box.height / 2) / zoom,
    };
  };

  const takeGrip = () => {
    const placement = motion.read();
    const limit = panLimit(geometry, placement.log);

    grip.current = {
      ...describeGrip([...pointers.current.values()]),
      free: {
        log: placement.log,
        x: unrubber(placement.x, limit.x, geometry.viewWidth * PAN_REACH),
        y: unrubber(placement.y, limit.y, geometry.viewHeight * PAN_REACH),
      },
    };
    samples.current = [];
  };

  const drag = (held: Grip, time: number) => {
    const { distance, middle } = describeGrip([...pointers.current.values()]);
    const range = zoomRange(geometry);
    const center = (range.max + range.min) / 2;
    const stretch = pointers.current.size > 1 ? Math.log(distance / held.distance) : 0;

    const log =
      center + rubber(held.free.log + stretch - center, (range.max - range.min) / 2, ZOOM_REACH);

    const zoomed = zoomAbout(held.free, log, held.middle);
    const limit = panLimit(geometry, log);

    motion.place({
      log,
      x: rubber(zoomed.x + middle.x - held.middle.x, limit.x, geometry.viewWidth * PAN_REACH),
      y: rubber(zoomed.y + middle.y - held.middle.y, limit.y, geometry.viewHeight * PAN_REACH),
    });
    samples.current = [...samples.current.slice(-8), { time, ...middle }];
  };

  const countTap = (point: Point, time: number) => {
    const previous = lastTap.current;

    const isDouble =
      previous !== null &&
      time - previous.time < DOUBLE_TAP_MS &&
      Math.hypot(point.x - previous.x, point.y - previous.y) < DOUBLE_TAP_SLOP;

    lastTap.current = isDouble ? null : { ...point, time };

    if (isDouble) {
      onDoubleTap(point);
    }

    return isDouble;
  };

  const letGo = (event: PointerEvent<HTMLDivElement>) => {
    const point = pointers.current.get(event.pointerId);

    if (!point) {
      return;
    }

    const wasPinching = pointers.current.size > 1;

    pointers.current.delete(event.pointerId);

    if (pointers.current.size > 0) {
      takeGrip();

      return;
    }

    grip.current = null;
    onDraggingChange(false);

    const velocity = readVelocity(samples.current, event.timeStamp);
    const tapped = event.type === "pointerup" && !travelled.current && !wasPinching;

    if (tapped && countTap(point, event.timeStamp)) {
      return;
    }

    motion.fling(travelled.current ? velocity : { x: 0, y: 0 });
  };

  const onWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    onTouch();

    if (pointers.current.size > 0) {
      return;
    }

    const { x, y } = wheelPixels(event, geometry.viewHeight);

    if (event.ctrlKey || event.metaKey || wheelAction === "zoom") {
      const rate = event.ctrlKey && Math.abs(y) < 50 ? 0.01 : 0.0016;
      const delta = Math.min(0.5, Math.max(-0.5, -y * rate * wheelSensitivity));

      motion.zoomBy(delta, toCanvas(event), { duration: 0.16 });

      return;
    }

    const { log, x: fromX, y: fromY } = motion.read();
    const limit = panLimit(geometry, log);
    const across = event.shiftKey && x === 0;

    motion.place({
      log,
      x: rubber(fromX - (across ? y : x) * wheelSensitivity, limit.x, 1),
      y: rubber(fromY - (across ? 0 : y) * wheelSensitivity, limit.y, 1),
    });
  });

  const onSafariPinch = useEffectEvent((event: Event) => {
    event.preventDefault();

    if (pointers.current.size > 0 || !isSafariGesture(event)) {
      return;
    }

    if (event.type === "gesturestart") {
      safariZoom.current = 1;
    }

    onTouch();
    motion.zoomBy(Math.log(event.scale / safariZoom.current), toCanvas(event), { duration: 0.1 });
    safariZoom.current = event.scale;
  });

  useEffect(() => {
    const element = surface.current;

    const wheel = (event: WheelEvent) => {
      onWheel(event);
    };

    const pinch = (event: Event) => {
      onSafariPinch(event);
    };

    element?.addEventListener("wheel", wheel, { passive: false });
    element?.addEventListener("gesturestart", pinch);
    element?.addEventListener("gesturechange", pinch);

    return () => {
      element?.removeEventListener("wheel", wheel);
      element?.removeEventListener("gesturestart", pinch);
      element?.removeEventListener("gesturechange", pinch);
    };
  }, [surface]);

  return {
    onLostPointerCapture: letGo,
    onPointerCancel: letGo,
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || pointers.current.size > 1) {
        return;
      }

      event.currentTarget.setPointerCapture(event.pointerId);
      onTouch();
      motion.stop();

      if (pointers.current.size === 0) {
        travelled.current = false;
        onDraggingChange(true);
      } else {
        travelled.current = true;
      }

      pointers.current.set(event.pointerId, toCanvas(event));
      takeGrip();
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      const held = grip.current;

      if (!held || !pointers.current.has(event.pointerId)) {
        return;
      }

      pointers.current.set(event.pointerId, toCanvas(event));

      if (!travelled.current) {
        const { middle } = describeGrip([...pointers.current.values()]);

        if (Math.hypot(middle.x - held.middle.x, middle.y - held.middle.y) < TAP_SLOP) {
          return;
        }

        travelled.current = true;
        takeGrip();

        return;
      }

      drag(held, event.timeStamp);
    },
    onPointerUp: letGo,
  };
};
