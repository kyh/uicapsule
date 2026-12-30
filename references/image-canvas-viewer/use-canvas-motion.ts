import { useEffect, useMemo, useRef } from "react";
import { animate, useMotionValue } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

import { panLimit, settlePlacement, zoomAbout, zoomRange } from "./canvas-math";
import type { Geometry, Placement, Point } from "./canvas-math";

const CENTER: Point = { x: 0, y: 0 };

const PAN_ONLY = 0.04;

interface FlyOptions {
  bounce?: number;
  duration?: number;
}

interface CanvasMotionOptions {
  geometry: Geometry;
  /** Seconds a flung image keeps gliding. */
  glide: number;
  instant: boolean;
}

/** Moves the image: direct writes while it is held, springs and inertia once it is let go. */
export const useCanvasMotion = ({ geometry, glide, instant }: CanvasMotionOptions) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const log = useMotionValue(0);
  const running = useRef<AnimationPlaybackControls[]>([]);
  const target = useRef<Placement | null>(null);
  const values = useMemo(() => ({ log, x, y }), [log, x, y]);

  const read = () => ({ log: log.get(), x: x.get(), y: y.get() });

  const stop = () => {
    for (const controls of running.current) {
      controls.stop();
    }

    running.current = [];
    target.current = null;
  };

  const place = (next: Placement) => {
    stop();
    log.set(next.log);
    x.set(next.x);
    y.set(next.y);
  };

  const flyTo = (next: Placement, { bounce = 0, duration = 0.42 }: FlyOptions = {}) => {
    const end = settlePlacement(geometry, next);

    if (instant) {
      place(end);

      return;
    }

    stop();
    target.current = end;

    const start = read();
    const spring = { bounce, type: "spring", visualDuration: duration } as const;
    const change = end.log - start.log;

    if (Math.abs(change) < PAN_ONLY) {
      running.current = [
        animate(log, end.log, spring),
        animate(x, end.x, spring),
        animate(y, end.y, spring),
      ];

      return;
    }

    const ratio = Math.exp(change);

    const fixed = {
      x: (end.x - start.x * ratio) / (1 - ratio),
      y: (end.y - start.y * ratio) / (1 - ratio),
    };

    running.current = [
      animate(log, end.log, {
        ...spring,
        onUpdate: (value) => {
          const placed = zoomAbout(start, value, fixed);

          x.set(placed.x);
          y.set(placed.y);
        },
      }),
    ];
  };

  const zoomBy = (delta: number, anchor: Point = CENTER, options: FlyOptions = {}) => {
    const range = zoomRange(geometry);
    const from = target.current?.log ?? log.get();
    const next = Math.min(range.max, Math.max(range.min, from + delta));

    flyTo(zoomAbout(read(), next, anchor), options);
  };

  const panBy = (delta: Point) => {
    const from = target.current ?? read();

    flyTo({ log: from.log, x: from.x + delta.x, y: from.y + delta.y }, { duration: 0.28 });
  };

  const fling = (velocity: Point) => {
    const limit = panLimit(geometry, log.get());

    if (instant || glide === 0 || Math.hypot(velocity.x, velocity.y) < 30) {
      flyTo(read(), { bounce: 0.1 });

      return;
    }

    stop();
    running.current = [
      { axis: x, edge: limit.x, speed: velocity.x },
      { axis: y, edge: limit.y, speed: velocity.y },
    ].map(({ axis, edge, speed }) =>
      animate(axis, axis.get() + speed * glide, {
        bounceDamping: 34,
        bounceStiffness: 280,
        max: edge,
        min: -edge,
        power: 1,
        restDelta: 0.3,
        timeConstant: glide * 1000,
        type: "inertia",
        velocity: (Math.abs(speed) < 1 ? 1 : speed) * glide,
      }),
    );
  };

  useEffect(
    () => () => {
      for (const controls of running.current) {
        controls.stop();
      }
    },
    [],
  );

  return { fling, flyTo, panBy, place, read, stop, values, zoomBy };
};

export type CanvasMotion = ReturnType<typeof useCanvasMotion>;
