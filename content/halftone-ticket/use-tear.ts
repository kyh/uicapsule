import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { animate, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

import { MAX_ANGLE, bridgesAlong, isSnapped } from "./seam";
import type { Seam } from "./seam";

const noop = () => null;

const DRAG_SLOP = 3;
const SIDE_PULL = 0.6;
const GRAVITY = 2400;
const FLIGHT_SECONDS = 0.95;
const TOP_SPEED = 1400;
const AUTO_TEAR_SECONDS = 0.62;
const PEEK_PULL = 0.13;

const RETURN_SPRING = { damping: 22, stiffness: 320, type: "spring" } as const;
const CATCH_UP = { damping: 24, stiffness: 420, type: "spring" } as const;
const ARRIVE = { damping: 30, stiffness: 260, type: "spring" } as const;

type Phase = "attached" | "loose" | "away";

interface Grab {
  deltaX: number;
  deltaY: number;
  dragging: boolean;
  pointerId: number;
  pullAtStart: number;
  x: number;
  y: number;
}

interface TearOptions {
  defaultTorn: boolean;
  onSnap: (along: number, force: number) => void;
  onTornChange?: (torn: boolean) => void;
  /** Seconds before a fresh stub arrives; 0 leaves the ticket torn. */
  resetAfter: number;
  /** Pixels of pull before the last fibre gives. */
  resistance: number;
  seam: Seam;
  torn?: boolean;
}

const clampSpeed = (speed: number) => Math.min(TOP_SPEED, Math.max(-TOP_SPEED, speed));

export const useTear = ({
  defaultTorn,
  onSnap,
  onTornChange,
  resetAfter,
  resistance,
  seam,
  torn: tornProp,
}: TearOptions) => {
  const reduceMotion = useReducedMotion() ?? false;
  const [innerTorn, setInnerTorn] = useState(tornProp ?? defaultTorn);
  const torn = tornProp ?? innerTorn;

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const opacity = useMotionValue(torn ? 0 : 1);
  const angle = useMotionValue(0);
  const widest = useMotionValue(torn ? MAX_ANGLE * 90 : 0);
  const hinge = useMotionValue(1);
  const lean = useMotionValue(0);
  const follow = useMotionValue(1);

  const direction = seam.stacked ? -1 : 1;
  const turnSign = (end: number) => (end === 1 ? direction : -direction);
  const rotate = useTransform(() => angle.get() * turnSign(hinge.get()));

  const phaseRef = useRef<Phase>(torn ? "away" : "attached");
  const pullRef = useRef(0);
  const grabRef = useRef<Grab | null>(null);
  const peekRef = useRef<number | null>(null);
  const motionsRef = useRef<AnimationPlaybackControls[]>([]);

  const halt = () => {
    for (const motion of motionsRef.current) {
      motion.stop();
    }

    motionsRef.current = [];
  };

  const trackPointer = () => {
    const grab = grabRef.current;

    if (grab) {
      x.set(grab.deltaX * follow.get());
      y.set(grab.deltaY * follow.get());
    }
  };

  const setPull = (pull: number) => {
    pullRef.current = Math.max(0, pull);
    const share = Math.min(1, pullRef.current / resistance);
    const nextAngle = MAX_ANGLE * share ** 1.2;
    const before = widest.get();
    const next = nextAngle < 0.12 ? 0 : Math.max(before, nextAngle);

    angle.set(nextAngle);
    lean.set(share);
    widest.set(next);

    if (next > before) {
      for (const along of bridgesAlong(seam)) {
        if (
          isSnapped(seam, along, hinge.get(), next) &&
          !isSnapped(seam, along, hinge.get(), before)
        ) {
          onSnap(along / seam.length, 0.5);
        }
      }
    }
  };

  const detach = () => {
    phaseRef.current = "loose";

    for (const along of bridgesAlong(seam)) {
      if (!isSnapped(seam, along, hinge.get(), widest.get())) {
        onSnap(along / seam.length, 0.8);
      }
    }

    widest.set(MAX_ANGLE * 90);
    motionsRef.current.push(
      animate(lean, 0, { damping: 9, stiffness: 420, type: "spring" }),
      animate(angle, 4, CATCH_UP),
    );
  };

  const commit = (next: boolean) => {
    setInnerTorn(next);
    onTornChange?.(next);
  };

  const flyAway = (speedX: number, speedY: number) => {
    phaseRef.current = "away";

    if (reduceMotion) {
      motionsRef.current.push(animate(opacity, 0, { duration: 0.25 }));

      return;
    }

    const start = { angle: angle.get(), x: x.get(), y: y.get() };
    const spin = 26 + Math.abs(speedX) * 0.02;

    motionsRef.current.push(
      animate(0, FLIGHT_SECONDS, {
        duration: FLIGHT_SECONDS,
        ease: "linear",
        onUpdate: (time) => {
          x.set(start.x + speedX * time);
          y.set(start.y + speedY * time + (GRAVITY * time * time) / 2);
          angle.set(start.angle + spin * time);
          opacity.set(Math.min(1, (FLIGHT_SECONDS - time) / 0.3));
        },
      }),
    );
  };

  const pullApart = () => {
    halt();
    grabRef.current = null;

    if (reduceMotion) {
      phaseRef.current = "away";
      widest.set(MAX_ANGLE * 90);
      motionsRef.current.push(animate(opacity, 0, { duration: 0.25 }));

      return;
    }

    motionsRef.current.push(
      animate(pullRef.current, resistance, {
        duration: AUTO_TEAR_SECONDS,
        ease: [0.6, 0, 0.7, 0.3],
        onComplete: () => {
          detach();
          flyAway(seam.stacked ? 90 : 340, seam.stacked ? 60 : -260);
        },
        onUpdate: setPull,
      }),
    );
  };

  const bringBack = () => {
    halt();
    phaseRef.current = "attached";
    pullRef.current = 0;
    grabRef.current = null;
    hinge.set(seam.stacked ? 0 : 1);
    peekRef.current = null;
    angle.jump(0);
    lean.jump(0);
    widest.set(0);
    opacity.set(0);
    x.jump(seam.stacked || reduceMotion ? 0 : 44);
    y.jump(seam.stacked && !reduceMotion ? 44 : 0);
    motionsRef.current.push(
      animate(opacity, 1, { duration: 0.25 }),
      animate(x, 0, ARRIVE),
      animate(y, 0, ARRIVE),
    );
  };

  const syncTorn = useEffectEvent((next: boolean) => {
    if (next && phaseRef.current === "attached") {
      pullApart();
    } else if (!next && phaseRef.current === "away") {
      bringBack();
    }
  });

  const expire = useEffectEvent(() => {
    commit(false);
  });

  useEffect(() => {
    syncTorn(torn);

    if (!torn || resetAfter <= 0) {
      return noop;
    }

    const timer = window.setTimeout(expire, (resetAfter + FLIGHT_SECONDS) * 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [torn, resetAfter]);

  useEffect(
    () => () => {
      for (const motion of motionsRef.current) {
        motion.stop();
      }
    },
    [],
  );

  const pullTo = (pull: number, onComplete?: () => void) => {
    halt();
    motionsRef.current.push(
      animate(pullRef.current, pull, { ...RETURN_SPRING, onComplete, onUpdate: setPull }),
    );
  };

  const settle = () => {
    peekRef.current = null;
    pullTo(0);
  };

  const endAt = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();

    const share = seam.stacked
      ? (event.clientX - box.left) / box.width
      : (event.clientY - box.top) / box.height;

    return share < 0.55 ? 1 : 0;
  };

  const peek = (event: PointerEvent<HTMLElement>) => {
    const end = endAt(event);

    if (
      event.pointerType !== "mouse" ||
      phaseRef.current !== "attached" ||
      torn ||
      reduceMotion ||
      peekRef.current === end
    ) {
      return;
    }

    peekRef.current = end;

    const lift = () => {
      hinge.set(end);
      pullTo(resistance * PEEK_PULL);
    };

    if (hinge.get() === end || pullRef.current < 0.5) {
      lift();
    } else {
      pullTo(0, lift);
    }
  };

  const release = () => {
    const grab = grabRef.current;
    grabRef.current = null;

    if (grab?.dragging !== true) {
      return;
    }

    if (phaseRef.current === "loose") {
      halt();
      flyAway(clampSpeed(x.getVelocity()), clampSpeed(y.getVelocity()));
      commit(true);
    } else if (phaseRef.current === "attached") {
      settle();
    }
  };

  const handlers = {
    onLostPointerCapture: release,
    onPointerCancel: release,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (torn || phaseRef.current !== "attached" || event.button !== 0 || grabRef.current) {
        return;
      }

      grabRef.current = {
        deltaX: 0,
        deltaY: 0,
        dragging: false,
        pointerId: event.pointerId,
        pullAtStart: 0,
        x: event.clientX,
        y: event.clientY,
      };
    },
    onPointerUp: release,
    onPointerLeave: () => {
      if (phaseRef.current === "attached" && !torn && grabRef.current?.dragging !== true) {
        grabRef.current = null;
        settle();
      }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const grab = grabRef.current;

      if (!grab) {
        peek(event);

        return;
      }

      if (grab.pointerId !== event.pointerId) {
        return;
      }

      const deltaX = event.clientX - grab.x;
      const deltaY = event.clientY - grab.y;
      grab.deltaX = deltaX;
      grab.deltaY = deltaY;

      if (!grab.dragging) {
        if (Math.hypot(deltaX, deltaY) < DRAG_SLOP) {
          return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        grab.dragging = true;
        grab.pullAtStart = pullRef.current;
        peekRef.current = null;
        halt();

        if (pullRef.current < 1) {
          hinge.set(endAt(event));
        }
      }

      if (phaseRef.current === "attached") {
        const across = seam.stacked ? deltaY : deltaX;
        const sideways = seam.stacked ? 0 : deltaY * turnSign(hinge.get()) * SIDE_PULL;
        setPull(grab.pullAtStart + across + Math.max(0, sideways));

        if (pullRef.current >= resistance) {
          detach();
          follow.jump(0);
          motionsRef.current.push(animate(follow, 1, { ...CATCH_UP, onUpdate: trackPointer }));
        }

        return;
      }

      trackPointer();
    },
  };

  return {
    angle,
    handlers,
    hinge,
    lean,
    opacity,
    rotate,
    handleTear: () => {
      commit(true);
    },
    torn,
    widest,
    x,
    y,
  };
};
