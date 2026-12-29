"use client";

import { createContext, use, useEffect, useId, useMemo, useRef } from "react";
import type { ComponentProps, CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";

import type { Point } from "./card-physics";
import { useCardWorld } from "./use-card-world";
import type { CardWorldHandle, CardWorldSettings } from "./use-card-world";

type Vars = CSSProperties & Record<`--${string}`, number | string>;

const SHOVE = 760;
const TAP = 5;
const FLICK_WINDOW = 90;

const SHOVES = new Map<string, readonly [x: number, y: number]>([
  ["ArrowDown", [0, 1]],
  ["ArrowLeft", [-1, 0]],
  ["ArrowRight", [1, 0]],
  ["ArrowUp", [0, -1]],
]);

const CardWorldContext = createContext<CardWorldHandle | null>(null);

interface Sample extends Point {
  at: number;
}

const flickOf = (trail: readonly Sample[], now: number) => {
  const recent = trail.filter((sample) => now - sample.at < FLICK_WINDOW);
  const [first] = recent;
  const last = recent.at(-1);

  if (!first || !last || last.at - first.at < 8) {
    return { x: 0, y: 0 };
  }

  const seconds = (last.at - first.at) / 1000;

  return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
};

interface CardHandleProps {
  cardId: string;
  handle: CardWorldHandle;
  label: string;
}

const CardHandle = ({ cardId, handle, label }: CardHandleProps) => {
  const drag = useRef<{ start: Point; trail: Sample[] } | null>(null);
  const { calm, locate, touch, world } = handle;

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) {
      return;
    }

    const start = locate(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { start, trail: [{ ...start, at: event.timeStamp }] };
    touch();
    world.grab(cardId, start);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (drag.current) {
      const point = locate(event);
      drag.current.trail = [...drag.current.trail.slice(-11), { ...point, at: event.timeStamp }];
      touch();
      world.moveTo(cardId, point);
    }
  };

  const letGo = (event: PointerEvent<HTMLElement>) => {
    const held = drag.current;

    if (!held) {
      return;
    }

    const point = locate(event);
    const flick = flickOf(held.trail, event.timeStamp);

    const moved = Math.max(
      ...held.trail.map((spot) => Math.hypot(spot.x - held.start.x, spot.y - held.start.y)),
    );

    const body = world.bodies.get(cardId);
    drag.current = null;
    touch();
    world.release(cardId, calm ? { x: 0, y: 0 } : flick);

    if (body && moved < TAP && event.type === "pointerup" && !calm) {
      const dx = body.x - point.x;
      const dy = body.y - point.y;
      const reach = Math.hypot(dx, dy) || 1;
      world.push(cardId, (dx / reach) * 420, (dy / reach) * 420, dx > 0 ? 1.2 : -1.2);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const shove = SHOVES.get(event.key);

    if (shove) {
      event.preventDefault();
      touch();
      world.push(cardId, shove[0] * SHOVE, shove[1] * SHOVE, (shove[0] - shove[1]) * 0.9);
    }
  };

  return (
    <Button
      data-slot="floating-card-handle"
      aria-label={`${label}, use the arrow keys to push`}
      className="absolute inset-0 cursor-grab touch-none rounded-[inherit] outline-0 outline-offset-3 outline-current focus-visible:outline-2 active:cursor-grabbing"
      onKeyDown={onKeyDown}
      onLostPointerCapture={letGo}
      onPointerCancel={letGo}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
    />
  );
};

export interface FloatingCardProps {
  /** Corner radius in pixels; it rounds the card and its collisions. */
  corner?: number;
  /** Where the card first appears, in stage pixels. It starts at rest in its place without one. */
  enterFrom?: Partial<Point>;
  /** Stable name reported by the stage's `onKnock`. */
  id?: string;
  /** Read out for the card's drag handle. */
  label: string;
  /** Resting angle in degrees. */
  tilt?: number;
}

/** A card with weight. Place it with `className` (`top`, `left`…): that spot is where it drifts home to. */
export const FloatingCard = ({
  children,
  corner = 32,
  enterFrom,
  id,
  label,
  tilt = 0,
  className,
  style,
  ...props
}: FloatingCardProps & Omit<ComponentProps<"article">, keyof FloatingCardProps>) => {
  const handle = use(CardWorldContext);
  const ref = useRef<HTMLElement>(null);
  const fallback = useId();
  const cardId = id ?? fallback;
  const register = handle?.register;
  const world = handle?.world;
  const entry = useRef(enterFrom);

  useEffect(() => {
    const element = ref.current;

    return element && register
      ? register({
          angle: (tilt * Math.PI) / 180,
          element,
          id: cardId,
          radius: corner,
          start: entry.current,
        })
      : undefined;
  }, [cardId, corner, register, tilt]);

  useEffect(
    () => () => {
      world?.drop(cardId);
    },
    [cardId, world],
  );

  const vars: Vars = {
    ...style,
    "--lift": 0,
    borderRadius: corner,
    transform: `rotate(${String(tilt)}deg)`,
  };

  return (
    <article
      data-slot="floating-card"
      className={cn(
        "absolute isolate w-60 p-6 select-none data-held:z-30",
        "will-change-transform",
        className,
      )}
      {...props}
      ref={ref}
      style={vars}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] shadow-[0_calc(20px/var(--weight,1))_calc(50px/var(--weight,1))_rgb(0_0_0/calc(0.05*var(--weight,1)))]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-(--lift) shadow-[0_36px_70px_rgb(0_0_0/0.16),0_8px_18px_rgb(0_0_0/0.06)]"
      />
      {children}
      {handle && <CardHandle cardId={cardId} handle={handle} label={label} />}
    </article>
  );
};

export interface FloatingCardsProps extends Partial<CardWorldSettings> {
  /** How far resting cards and children lean after the pointer, 0 to turn it off. */
  parallax?: number;
}

/** The stage: a small rigid-body world its `FloatingCard` children live in. */
export const FloatingCards = ({
  autoToss = true,
  bounce = 0.45,
  children,
  drift = 1,
  float = 5,
  onKnock,
  parallax = 1,
  revving = false,
  tossEvery = 3.4,
  weight = 1,
  className,
  onPointerMove,
  style,
  ...props
}: FloatingCardsProps & Omit<ComponentProps<"div">, keyof FloatingCardsProps>) => {
  const ref = useRef<HTMLDivElement>(null);

  const handle = useCardWorld(ref, {
    autoToss,
    bounce,
    drift,
    float,
    onKnock,
    revving,
    tossEvery,
    weight,
  });

  const { calm, locate, register, touch, world } = handle;

  const context = useMemo(
    () => ({ calm, locate, register, touch, world }),
    [calm, locate, register, touch, world],
  );

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);

    if (event.pointerType === "mouse") {
      const stage = event.currentTarget;
      const { x, y } = locate(event);

      const lean = {
        x: (x / stage.clientWidth - 0.5) * parallax,
        y: (y / stage.clientHeight - 0.5) * parallax,
      };

      world.leanTo(lean.x, lean.y);
      stage.style.setProperty("--lean-x", lean.x.toFixed(4));
      stage.style.setProperty("--lean-y", lean.y.toFixed(4));
    }
  };

  const vars: Vars = { ...style, "--weight": weight };

  return (
    <CardWorldContext value={context}>
      <div
        data-slot="floating-cards"
        className={cn("relative overflow-hidden", className)}
        {...props}
        ref={ref}
        style={vars}
        onPointerMove={follow}
      >
        {children}
      </div>
    </CardWorldContext>
  );
};
