"use client";

import { createContext, useContext, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import type { ComponentProps, Ref } from "react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";

import { createGarden } from "./garden";
import type { Garden, GardenOptions } from "./garden";
import { readGround } from "./ground";
import type { Bloom } from "./sprites";

export interface PixelGardenActions {
  gust: (strength?: number) => void;
  regrow: () => void;
}

interface GardenValue {
  burstMain: () => void;
  register: (element: HTMLElement | null) => void;
}

const GardenContext = createContext<GardenValue | null>(null);

const TOUR_SPOTS = [
  { x: 0.3, y: 0.86 },
  { x: 0.66, y: 0.3 },
  { x: 0.9, y: 0.8 },
  { x: 0.24, y: 0.36 },
  { x: 0.6, y: 0.84 },
];

const IDLE_MS = 4000;

const isControl = (target: EventTarget | null) =>
  target instanceof Element && target.closest("a,button,input,textarea,[role=menu]") !== null;

const bottomCenter = (slot: DOMRect, frame: DOMRect) => ({
  unit: slot.width / 12,
  x: slot.left - frame.left + slot.width / 2,
  y: slot.bottom - frame.top,
});

interface OwnProps {
  actionsRef?: Ref<PixelGardenActions>;
  autoPlay?: boolean;
  bloom?: Bloom;
  drift?: number;
  growSpeed?: number;
  gustEvery?: number;
  lean?: number;
  scatter?: number;
  shed?: number;
  wind?: number;
}

type PixelGardenProps = Omit<ComponentProps<"section">, keyof OwnProps> & OwnProps;

export const PixelGarden = ({
  actionsRef,
  autoPlay = true,
  bloom = "sunflower",
  children,
  className,
  drift = 1,
  growSpeed = 1,
  gustEvery = 5,
  lean = 5,
  scatter = 7,
  shed = 0.8,
  wind = 1,
  ...props
}: PixelGardenProps) => {
  const still = useReducedMotion() ?? false;
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLElement>(null);
  const garden = useRef<Garden>(null);
  const repaint = useRef<(() => void) | null>(null);
  const touchedAt = useRef(Number.NEGATIVE_INFINITY);
  const options: GardenOptions = { drift, growSpeed, lean, scatter, shed, still, wind };
  const latest = useRef({ bloom, options });

  useEffect(() => {
    latest.current = { bloom, options };
    garden.current?.setOptions(options);
    garden.current?.setMainBloom(bloom);
    repaint.current?.();
  });

  useEffect(() => {
    const start = (
      section: HTMLElement,
      surface: HTMLCanvasElement,
      context: CanvasRenderingContext2D,
    ) => {
      const world = createGarden(latest.current.options);
      garden.current = world;
      let frame = 0;
      let last = 0;
      let scale = 1;
      let onScreen = true;

      const measure = () => {
        const box = section.getBoundingClientRect();
        scale = Math.min(2, window.devicePixelRatio || 1);
        surface.width = Math.round(box.width * scale);
        surface.height = Math.round(box.height * scale);
        world.resize(box.width, box.height);

        if (slot.current) {
          world.setMain({
            bloom: latest.current.bloom,
            ...bottomCenter(slot.current.getBoundingClientRect(), box),
          });
        }

        const ground = readGround(section);

        if (ground) {
          world.setGround(ground);
        }

        repaint.current?.();
      };

      const tick = (time: number) => {
        const elapsed = last === 0 ? 0.016 : Math.min(0.05, (time - last) / 1000);
        last = time;
        world.step(elapsed);
        world.draw(context, scale);
        frame = requestAnimationFrame(tick);
      };

      const sync = () => {
        cancelAnimationFrame(frame);
        last = 0;

        if (onScreen && !document.hidden && !still) {
          frame = requestAnimationFrame(tick);
        }
      };

      repaint.current = () => {
        if (still) {
          world.step(0);
          world.draw(context, scale);
        }
      };

      world.resize(section.clientWidth, section.clientHeight);
      world.setOptions(latest.current.options);
      measure();

      const sizes = new ResizeObserver(measure);
      sizes.observe(section);

      if (slot.current) {
        sizes.observe(slot.current);
      }

      const views = new IntersectionObserver(([entry]) => {
        onScreen = entry?.isIntersecting ?? true;
        sync();
      });

      views.observe(section);
      document.addEventListener("visibilitychange", sync);
      document.fonts.addEventListener("loadingdone", measure);
      sync();

      return () => {
        cancelAnimationFrame(frame);
        sizes.disconnect();
        views.disconnect();
        document.removeEventListener("visibilitychange", sync);
        document.fonts.removeEventListener("loadingdone", measure);
        garden.current = null;
        repaint.current = null;
      };
    };

    const context = canvas.current?.getContext("2d");

    return root.current && canvas.current && context
      ? start(root.current, canvas.current, context)
      : undefined;
  }, [still]);

  useEffect(() => {
    const section = root.current;
    const down = { x: 0, y: 0 };
    const last = { inside: false, time: 0 };

    const locate = (event: MouseEvent) => {
      const box = section?.getBoundingClientRect();

      return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
    };

    const press = (event: PointerEvent) => {
      down.x = event.clientX;
      down.y = event.clientY;
    };

    const move = (event: PointerEvent) => {
      const { x, y } = locate(event);
      touchedAt.current = performance.now();
      garden.current?.brush(x, y, (event.timeStamp - last.time) / 1000, !last.inside);
      last.inside = true;
      last.time = event.timeStamp;
    };

    const leave = () => {
      last.inside = false;
      garden.current?.leave();
    };

    const release = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        leave();
      }
    };

    const click = (event: MouseEvent) => {
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8;

      if (moved || isControl(event.target)) {
        return;
      }

      const { x, y } = locate(event);
      touchedAt.current = performance.now();
      garden.current?.poke(x, y);
      repaint.current?.();
    };

    section?.addEventListener("pointerdown", press);
    section?.addEventListener("pointermove", move);
    section?.addEventListener("pointerup", release);
    section?.addEventListener("pointercancel", leave);
    section?.addEventListener("pointerleave", leave);
    section?.addEventListener("click", click);

    return () => {
      section?.removeEventListener("pointerdown", press);
      section?.removeEventListener("pointermove", move);
      section?.removeEventListener("pointerup", release);
      section?.removeEventListener("pointercancel", leave);
      section?.removeEventListener("pointerleave", leave);
      section?.removeEventListener("click", click);
    };
  }, []);

  useEffect(() => {
    let turn = 0;

    const play = () => {
      const world = garden.current;

      if (
        !autoPlay ||
        still ||
        !world ||
        document.hidden ||
        performance.now() - touchedAt.current < IDLE_MS
      ) {
        return;
      }

      const spot = TOUR_SPOTS[Math.floor(turn / 2) % TOUR_SPOTS.length];

      if (turn % 2 === 0 || !spot || !root.current) {
        world.gust(turn % 4 === 0 ? 1 : 1.35);
      } else {
        world.plant(
          root.current.clientWidth * spot.x,
          root.current.clientHeight * spot.y,
          gustEvery * 2.4,
        );
      }

      turn += 1;
    };

    const first = setTimeout(play, 2600);
    const timer = setInterval(play, (gustEvery * 1000) / 2);

    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [autoPlay, gustEvery, still]);

  useImperativeHandle(
    actionsRef,
    () => ({
      gust: (strength = 1) => garden.current?.gust(strength),
      regrow: () => garden.current?.regrow(),
    }),
    [],
  );

  const value = useMemo(
    () => ({
      burstMain: () => {
        touchedAt.current = performance.now();
        garden.current?.burstMain();
        repaint.current?.();
      },
      register: (element: HTMLElement | null) => {
        slot.current = element;
      },
    }),
    [],
  );

  return (
    <GardenContext value={value}>
      <section
        data-slot="pixel-garden"
        className={cn("relative touch-pan-y overflow-hidden", className)}
        {...props}
        ref={root}
      >
        {children}
        <canvas
          ref={canvas}
          aria-hidden="true"
          data-slot="pixel-garden-canvas"
          className="pointer-events-none absolute inset-0 z-20 size-full"
        />
      </section>
    </GardenContext>
  );
};

export const PixelFlower = ({ className, ...props }: ComponentProps<typeof Button>) => {
  const garden = useContext(GardenContext);

  return (
    <Button
      data-slot="pixel-flower"
      aria-label="Scatter the flower"
      {...props}
      ref={garden?.register}
      onClick={(event) => {
        props.onClick?.(event);
        garden?.burstMain();
      }}
      className={cn(
        "aspect-[2/5] cursor-pointer rounded-sm outline-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white",
        className,
      )}
    />
  );
};
