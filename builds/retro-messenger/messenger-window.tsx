"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { animate, motion, useAnimate, useMotionValue, useReducedMotion } from "motion/react";
import type { HTMLMotionProps, PanInfo } from "motion/react";
import { cn } from "cn";

import type { Frame, Point } from "./messenger-state";

const SETTLE = { bounce: 0.12, type: "spring", visualDuration: 0.32 } as const;
const SHAKE_STEPS = 18;
const ARROW_STEP = 16;

export interface Box extends Point {
  width: number;
  height: number;
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const ARROWS = new Map<string, Point>([
  ["ArrowDown", { x: 0, y: ARROW_STEP }],
  ["ArrowLeft", { x: -ARROW_STEP, y: 0 }],
  ["ArrowRight", { x: ARROW_STEP, y: 0 }],
  ["ArrowUp", { x: 0, y: -ARROW_STEP }],
]);

const clampPoint = ({ x, y }: Point, { left, top, right, bottom }: Bounds) => ({
  x: Math.min(right, Math.max(left, x)),
  y: Math.min(bottom, Math.max(top, y)),
});

const shakePath = (strength: number, phase: number) =>
  Array.from({ length: SHAKE_STEPS + 1 }, (_, step) => {
    const fade = 1 - (step / SHAKE_STEPS) ** 3;

    return Math.sin(step * 2.4 + phase) * strength * fade * (step === 0 ? 0 : 1);
  });

const WindowButton = ({
  className,
  ...props
}: Omit<Button.Props, "className"> & { className?: string }) => (
  <Button
    className={cn(
      "relative grid size-5.25 place-items-center rounded-[3px] border border-black bg-linear-to-b from-(--rm-button-from) to-(--rm-button-to) shadow-[inset_0_0_0_1px_#fff,0_1px_0_rgb(255_255_255/0.5)] outline-0 after:absolute after:-inset-y-2 after:inset-x-0 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white active:brightness-90",
      className,
    )}
    {...props}
  />
);

export interface WindowHandlers {
  onFocusWindow: () => void;
  onMove: (position: Point) => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

export interface MessengerWindowProps extends WindowHandlers {
  title: string;
  icon: ReactNode;
  mode: Frame["mode"];
  /** Orange title bar while a message waits in a window that is not in front. */
  alert: boolean;
  active: boolean;
  box: Box;
  bounds: Bounds;
  /** Counts up; every increase shakes the window once. */
  shakes: number;
  /** How far a nudge throws the window, in pixels. */
  nudgeStrength?: number;
  /** Length of a nudge in seconds. */
  nudgeDuration: number;
}

export const MessengerWindow = ({
  title,
  icon,
  mode,
  alert,
  active,
  box,
  bounds,
  shakes,
  nudgeStrength = 9,
  nudgeDuration,
  onFocusWindow,
  onMove,
  onMinimize,
  onMaximize,
  onClose,
  className,
  children,
  style,
  ...props
}: MessengerWindowProps &
  Omit<HTMLMotionProps<"section">, keyof MessengerWindowProps | "children"> & {
    children: ReactNode;
  }) => {
  const reduced = useReducedMotion() === true;
  const x = useMotionValue(box.x);
  const y = useMotionValue(box.y);
  const grabbed = useRef<Point | null>(null);
  const [scope, animateShake] = useAnimate<HTMLDivElement>();
  const lastShake = useRef(shakes);
  const isMinimized = mode === "minimized";
  const canMove = mode === "normal";

  const settle = useEffectEvent((next: Point) => {
    if (grabbed.current) {
      return [];
    }

    const transition = reduced ? { duration: 0 } : SETTLE;

    return [animate(x, next.x, transition), animate(y, next.y, transition)];
  });

  useEffect(() => {
    const moves = settle({ x: box.x, y: box.y });

    return () => {
      for (const move of moves) {
        move.stop();
      }
    };
  }, [box.x, box.y]);

  const shake = useEffectEvent(() => {
    if (reduced) {
      animateShake(scope.current, { opacity: [1, 0.55, 1, 0.55, 1] }, { duration: nudgeDuration });

      return;
    }

    animateShake(
      scope.current,
      { x: shakePath(nudgeStrength, 0), y: shakePath(nudgeStrength * 0.7, 1.9) },
      { duration: nudgeDuration, ease: "linear" },
    );
  });

  useEffect(() => {
    if (lastShake.current !== shakes) {
      lastShake.current = shakes;
      shake();
    }
  }, [shakes]);

  const handlePan = (_: PointerEvent, { offset }: PanInfo) => {
    const origin = grabbed.current;

    if (origin) {
      const next = clampPoint({ x: origin.x + offset.x, y: origin.y + offset.y }, bounds);
      x.set(next.x);
      y.set(next.y);
    }
  };

  const handlePanEnd = () => {
    if (grabbed.current) {
      grabbed.current = null;
      onMove({ x: x.get(), y: y.get() });
    }
  };

  const handleArrow = (event: KeyboardEvent) => {
    const step = ARROWS.get(event.key);

    if (step && canMove) {
      event.preventDefault();
      onMove(clampPoint({ x: box.x + step.x, y: box.y + step.y }, bounds));
    }
  };

  return (
    <motion.section
      aria-label={title}
      data-active={active || undefined}
      data-alert={alert || undefined}
      data-mode={mode}
      className={cn("group/window absolute top-0 left-0", className)}
      initial={{ opacity: 0, scale: reduced ? 1 : 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: reduced ? 1 : 0.97, transition: { duration: 0.1 } }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      {...props}
      onPointerDownCapture={onFocusWindow}
      onFocusCapture={onFocusWindow}
      style={{ ...style, height: box.height, width: box.width, x, y }}
    >
      <div
        ref={scope}
        className="flex size-full flex-col overflow-hidden rounded-t-lg border border-(--rm-frame) bg-(--rm-surface) shadow-[2px_2px_8px_rgb(0_0_0/0.4)] group-data-active/window:shadow-[4px_6px_18px_rgb(0_0_0/0.45)]"
      >
        <div
          data-slot="retro-messenger-title-bar"
          className={cn(
            "relative flex h-7 shrink-0 items-center gap-0.5 rounded-t-[7px] border-b border-(--rm-button-edge) bg-[linear-gradient(to_bottom,var(--rm-title-a)_0%,var(--rm-title-b)_45%,var(--rm-title-c)_50%,var(--rm-title-d)_100%)] pr-2 not-group-data-active/window:saturate-60",
            "group-data-alert/window:bg-[linear-gradient(to_bottom,#ffe0b0_0%,#ffbe5c_45%,#f79a1c_50%,#ffc266_100%)] group-data-alert/window:saturate-100 motion-safe:group-data-alert/window:animate-pulse",
          )}
        >
          <Button
            aria-label={`Move ${title} with the arrow keys`}
            onKeyDown={handleArrow}
            onDoubleClick={onMaximize}
            onClick={isMinimized ? onMinimize : undefined}
            render={
              <motion.button
                onPanStart={() => {
                  grabbed.current = canMove ? { x: x.get(), y: y.get() } : null;
                }}
                onPan={handlePan}
                onPanEnd={handlePanEnd}
              />
            }
            className="flex h-full min-w-0 flex-1 cursor-default touch-none items-center gap-1.5 rounded-tl-[7px] pl-2 text-left font-bold tracking-wide text-white outline-0 [text-shadow:1px_1px_1px_rgb(0_0_0/0.5)] focus-visible:outline-1 focus-visible:-outline-offset-3 focus-visible:outline-dotted focus-visible:outline-white"
          >
            {icon}
            <span className="truncate">{title}</span>
          </Button>
          <WindowButton
            aria-label={isMinimized ? `Restore ${title}` : `Minimize ${title}`}
            onClick={onMinimize}
          >
            <span
              className={cn(
                isMinimized
                  ? "size-2 rounded-[1px] border-[1.5px] border-t-[2.5px] border-white"
                  : "mt-1.5 h-0.5 w-2.5 bg-white",
              )}
            />
          </WindowButton>
          <WindowButton
            aria-label={mode === "maximized" ? `Restore size of ${title}` : `Maximize ${title}`}
            onClick={onMaximize}
          >
            <span className="size-2.5 rounded-[1px] border-2 border-white" />
          </WindowButton>
          <WindowButton
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="from-[#e87a76] to-[#c9392e]"
          >
            <svg aria-hidden viewBox="0 0 10 10" className="size-2.5" stroke="#fff" strokeWidth="2">
              <path d="M1 1l8 8M9 1l-8 8" />
            </svg>
          </WindowButton>
        </div>
        <div className={cn("flex min-h-0 flex-1 flex-col", isMinimized && "hidden")}>
          {children}
        </div>
      </div>
    </motion.section>
  );
};
