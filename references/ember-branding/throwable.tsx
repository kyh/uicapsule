"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import type { AnimationPlaybackControls, MotionValue } from "motion/react";

const LIFT = 6;
const THROW_DISTANCE = 120;

export interface Point {
  x: number;
  y: number;
}

interface Origin {
  height: number;
  left: number;
  top: number;
  width: number;
}

interface GhostProps {
  children: ReactNode;
  className?: string;
  glow: MotionValue<number>;
  layer: HTMLElement;
  opacity: MotionValue<number>;
  origin: Origin;
  scale: MotionValue<number>;
  x: MotionValue<number>;
  y: MotionValue<number>;
}

const Ghost = ({ children, className, glow, layer, opacity, origin, scale, x, y }: GhostProps) => {
  const lean = useTransform(useVelocity(x), [-1800, 1800], [-16, 16]);
  const rotate = useSpring(lean, { damping: 24, stiffness: 260 });

  return createPortal(
    <motion.div
      className={cn(className, "absolute m-0 bg-[#0b0a0a] will-change-transform")}
      style={{ ...origin, opacity, rotate, scale, x, y }}
    >
      {children}
      <motion.span
        className="absolute -inset-px bg-(--kiln-halo) shadow-[0_0_60px_12px_var(--kiln-halo)]"
        style={{ opacity: glow }}
      />
    </motion.div>,
    layer,
  );
};

interface ThrowableProps {
  /** Finds the heart of the fire, in client coordinates. */
  aim: () => Point;
  /** Throws by itself whenever this changes to a new number. */
  cue?: number;
  /** Where the lifted copy is drawn, so no scroll area clips it. */
  layer: HTMLElement | null;
  /** Fires as it lands, with the landing point in client coordinates. */
  onLand: (point: Point) => void;
}

/** A button that can be pressed, or picked up and thrown on the fire. */
export const Throwable = ({
  aim,
  children,
  className,
  cue = 0,
  layer,
  onLand,
  ...props
}: ThrowableProps &
  Omit<ComponentProps<typeof Button>, keyof ThrowableProps | "className"> & {
    className?: string;
  }) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const gripRef = useRef<{ lifted: boolean; start: Point } | null>(null);
  const draggedRef = useRef(false);
  const flightRef = useRef<AnimationPlaybackControls[]>([]);
  const seenCue = useRef(cue);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const still = useReducedMotion() ?? false;
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const opacity = useMotionValue(1);
  const glow = useMotionValue(0);

  const halt = () => {
    for (const flight of flightRef.current) {
      flight.stop();
    }

    flightRef.current = [];
  };

  const lift = () => {
    halt();
    const box = buttonRef.current?.getBoundingClientRect();

    const from = {
      height: box?.height ?? 0,
      left: box?.left ?? 0,
      top: box?.top ?? 0,
      width: box?.width ?? 0,
    };

    setOrigin(from);
    x.set(0);
    y.set(0);
    scale.set(1);
    opacity.set(1);
    glow.set(0);

    return from;
  };

  const burn = (from: Origin, target: Point) => {
    halt();
    const toX = target.x - from.left - from.width / 2;
    const toY = target.y - from.top - from.height / 2;
    const crest = Math.min(y.get(), toY) - 46;
    const duration = 0.62;
    flightRef.current = [
      animate(x, toX, {
        duration,
        ease: [0.45, 0.05, 0.7, 0.75],
        onComplete: () => {
          onLand(target);
        },
      }),
      animate(y, [y.get(), crest, toY], { duration, ease: ["easeOut", "easeIn"] }),
      animate(scale, 0.3, { duration: duration + 0.16, ease: "easeIn" }),
      animate(glow, 1, { delay: duration * 0.45, duration: duration * 0.55, ease: "easeIn" }),
      animate(opacity, 0, {
        delay: duration - 0.04,
        duration: 0.2,
        onComplete: () => {
          setOrigin(null);
        },
      }),
    ];
  };

  const land = (from: Origin) => {
    const spring = { bounce: 0.22, type: "spring", visualDuration: 0.36 } as const;
    flightRef.current = [
      animate(x, 0, { ...spring, velocity: x.getVelocity() }),
      animate(y, 0, {
        ...spring,
        onComplete: () => {
          setOrigin((current) => (current === from ? null : current));
        },
        velocity: y.getVelocity(),
      }),
      animate(scale, 1, spring),
    ];
  };

  const throwNow = () => {
    const target = aim();

    if (still || !layer) {
      onLand(target);

      return;
    }

    burn(lift(), target);
  };

  const throwRef = useRef(throwNow);

  useEffect(() => {
    throwRef.current = throwNow;
  });

  useEffect(() => {
    if (cue !== seenCue.current) {
      seenCue.current = cue;
      throwRef.current();
    }
  }, [cue]);

  useEffect(
    () => () => {
      for (const flight of flightRef.current) {
        flight.stop();
      }
    },
    [],
  );

  const release = (point: Point | null) => {
    const grip = gripRef.current;
    gripRef.current = null;

    if (!grip || !grip.lifted || !origin) {
      return;
    }

    if (point && Math.hypot(point.x - grip.start.x, point.y - grip.start.y) > THROW_DISTANCE) {
      burn(origin, aim());
    } else {
      land(origin);
    }
  };

  return (
    <>
      <Button
        data-slot="throwable"
        data-lifted={origin ? "" : undefined}
        className={cn(
          "relative touch-pan-y select-none outline-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--kiln-main) data-lifted:border-dashed",
          className,
        )}
        {...props}
        ref={buttonRef}
        onClick={() => {
          if (draggedRef.current) {
            draggedRef.current = false;

            return;
          }

          throwNow();
        }}
        onDragStart={(event) => {
          event.preventDefault();
        }}
        onPointerCancel={() => {
          release(null);
        }}
        onPointerDown={(event) => {
          draggedRef.current = false;

          if (event.button === 0 && !still) {
            gripRef.current = { lifted: false, start: { x: event.clientX, y: event.clientY } };
          }
        }}
        onPointerMove={(event) => {
          const grip = gripRef.current;

          if (!grip) {
            return;
          }

          const dx = event.clientX - grip.start.x;
          const dy = event.clientY - grip.start.y;

          if (!grip.lifted && Math.hypot(dx, dy) > LIFT) {
            grip.lifted = true;
            draggedRef.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            lift();
            flightRef.current = [animate(scale, 1.05, { duration: 0.16 })];
          }

          if (grip.lifted) {
            x.set(dx);
            y.set(dy);
          }
        }}
        onPointerUp={(event) => {
          release({ x: event.clientX, y: event.clientY });
        }}
      >
        <span className={cn("contents", origin && "[&>*]:opacity-25")}>{children}</span>
      </Button>
      {origin && layer ? (
        <Ghost
          className={className}
          glow={glow}
          layer={layer}
          opacity={opacity}
          origin={origin}
          scale={scale}
          x={x}
          y={y}
        >
          {children}
        </Ghost>
      ) : null}
    </>
  );
};
