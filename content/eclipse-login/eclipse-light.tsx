"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ComponentProps, RefObject } from "react";
import { animate, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { cn } from "cn";

import { createLight } from "./light-engine";

export type EclipsePhase = "error" | "idle" | "pending" | "success";

const MAX_PIXELS = 1_500_000;
const WIDE = 1024;
const SOFT = { damping: 20, stiffness: 60 };
const STILL_TIME = 2.4;

const channels = (hex: string) => {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? digits.replaceAll(/./gu, "$&$&") : digits;

  return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16) / 255);
};

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const measure = (canvas: HTMLCanvasElement, anchor: HTMLElement | null, ring: number) => {
  const bounds = canvas.getBoundingClientRect();
  const height = Math.max(1, bounds.height);
  const aspect = bounds.width / height;
  const wide = bounds.width >= WIDE;
  const left = anchor ? anchor.offsetLeft + 30 : bounds.width * 0.625;
  const top = anchor ? anchor.offsetTop + 14 : height * 0.2;
  const edge = wide ? left / height : aspect * 0.5;
  const openRadius = wide ? 0.8 : Math.max(0.6, aspect * 0.8);
  const openX = wide ? edge - openRadius : aspect * 0.5;
  const openY = wide ? 0.5 : 1 - top / height - openRadius;

  return {
    bounds,
    height,
    uCenter: [mix(openX, aspect * 0.5, ring), mix(openY, 0.5, ring)],
    uEdge: [edge],
    uPortrait: [wide ? 0 : 1],
    uRadius: [mix(openRadius, Math.min(0.3, aspect * 0.42), ring)],
  };
};

interface OwnProps {
  anchor?: RefObject<HTMLElement | null>;
  base?: string;
  bend?: number;
  charge?: number;
  core?: string;
  drift?: boolean;
  fringe?: string;
  glow?: number;
  light?: boolean;
  phase?: EclipsePhase;
  speed?: number;
  wave?: number;
  width?: number;
}

type EclipseLightProps = Omit<ComponentProps<"canvas">, keyof OwnProps | "height" | "ref"> &
  OwnProps;

const usePhaseMotion = (phase: EclipsePhase, still: boolean) => {
  const alarm = useMotionValue(0);
  const flash = useMotionValue(0);
  const pulse = useMotionValue(0);
  const ring = useMotionValue(0);

  useEffect(() => {
    const closing = phase === "success";
    const refused = phase === "error";
    const waiting = phase === "pending" ? 1 : 0;

    const controls = still
      ? [
          animate(ring, closing ? 1 : 0, { duration: 0 }),
          animate(alarm, refused ? 0.6 : 0, { duration: 0 }),
        ]
      : [
          animate(ring, closing ? 1 : 0, {
            bounce: closing ? 0.18 : 0,
            duration: closing ? 1.5 : 1.7,
            type: "spring",
          }),
          animate(pulse, waiting, { duration: 0.5 }),
          animate(flash, closing ? [0, 0, 1, 0] : [0, 0, 0, 0], {
            duration: 2.2,
            ease: "easeOut",
            times: [0, 0.2, 0.32, 1],
          }),
          animate(alarm, refused ? [1, 1, 0.35] : 0, {
            duration: refused ? 1.3 : 0.6,
            ease: "easeOut",
          }),
        ];

    return () => {
      for (const control of controls) {
        control.stop();
      }
    };
  }, [alarm, flash, phase, pulse, ring, still]);

  return { alarm, flash, pulse, ring };
};

export const EclipseLight = ({
  anchor,
  base = "#030407",
  bend = 0.5,
  charge = 0,
  className,
  core = "#ffffff",
  drift = true,
  fringe = "#4a88ff",
  glow = 1,
  light = false,
  phase = "idle",
  speed = 1,
  wave = 1,
  width = 1,
  ...props
}: EclipseLightProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion() ?? false;
  const [failed, setFailed] = useState(false);
  const { alarm, flash, pulse, ring } = usePhaseMotion(phase, still);
  const filled = useSpring(charge, SOFT);
  const pointer = useRef({ seen: false, x: 0, y: 0 });
  const eased = useRef({ pull: 0, x: 0, y: 0 });
  const clock = useRef(STILL_TIME);
  const redraw = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (still) {
      filled.jump(charge);
    } else {
      filled.set(charge);
    }
  }, [charge, filled, still]);

  const frame = useEffectEvent((element: HTMLCanvasElement, delta: number) => {
    const closed = ring.get();
    const { bounds, height, ...geometry } = measure(element, anchor?.current ?? null, closed);

    clock.current += delta * speed;

    const time = clock.current;
    const { seen, x, y } = pointer.current;
    const [centerX = 0, centerY = 0] = geometry.uCenter;
    const [portrait = 0] = geometry.uPortrait;
    const [radius = 0] = geometry.uRadius;
    const roam = Math.sin(time * 0.42) * 0.55 + (portrait === 1 ? Math.PI / 2 : 0);
    const stretch = radius + 0.22 * Math.sin(time * 0.77);

    const target = seen
      ? { pull: 1, x: (x - bounds.left) / height, y: 1 - (y - bounds.top) / height }
      : {
          pull: drift && !still ? 0.8 : 0,
          x: centerX + Math.cos(roam) * stretch,
          y: centerY + Math.sin(roam) * stretch,
        };

    const ease = 1 - Math.exp(-delta * 5);

    eased.current.pull = mix(eased.current.pull, target.pull, ease);
    eased.current.x = mix(eased.current.x, target.x, ease);
    eased.current.y = mix(eased.current.y, target.y, ease);

    return {
      ...geometry,
      uAlarm: [alarm.get()],
      uBase: channels(base),
      uBend: [bend * eased.current.pull * (1 - closed * 0.85)],
      uCharge: [filled.get()],
      uCore: channels(core),
      uFlash: [flash.get()],
      uFringe: channels(fringe),
      uGlow: [glow],
      uLight: [light ? 1 : 0],
      uPointer: [eased.current.x, eased.current.y],
      uPulse: [pulse.get()],
      uRing: [closed],
      uTime: [time],
      uWave: [wave],
      uWidth: [width],
    };
  });

  useEffect(() => {
    const element = canvas.current;
    const engine = element ? createLight(element) : null;
    const controller = new AbortController();
    const { signal } = controller;
    let request = 0;
    let previous = 0;

    if (!element || !engine) {
      setFailed(true);

      return () => {
        controller.abort();
      };
    }

    const resize = () => {
      const { clientHeight, clientWidth } = element;

      const density = Math.min(
        window.devicePixelRatio,
        1.5,
        Math.sqrt(MAX_PIXELS / Math.max(1, clientWidth * clientHeight)),
      );

      element.width = Math.max(1, Math.round(clientWidth * density));
      element.height = Math.max(1, Math.round(clientHeight * density));
    };

    const tick = (now: number) => {
      const delta = previous === 0 ? 0 : Math.min(0.05, (now - previous) / 1000);

      previous = now;
      engine.draw(frame(element, still ? 0 : delta));
      request = document.hidden || still ? 0 : requestAnimationFrame(tick);
    };

    const wake = () => {
      if (request === 0) {
        previous = 0;
        request = requestAnimationFrame(tick);
      }
    };

    redraw.current = still ? wake : null;

    const observer = new ResizeObserver(() => {
      resize();
      wake();
    });

    observer.observe(element);
    document.addEventListener("visibilitychange", wake, { signal });
    window.addEventListener(
      "pointermove",
      (event) => {
        pointer.current = { seen: !still, x: event.clientX, y: event.clientY };
      },
      { passive: true, signal },
    );
    element.addEventListener(
      "webglcontextlost",
      () => {
        setFailed(true);
      },
      { signal },
    );

    return () => {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(request);
      engine.dispose();
    };
  }, [still]);

  useEffect(() => {
    redraw.current?.();
  });

  return (
    <canvas
      aria-hidden
      data-failed={failed || undefined}
      data-slot="eclipse-light"
      className={cn(
        "pointer-events-none block size-full data-failed:bg-[radial-gradient(circle_80svh_at_calc(62%-80svh)_50%,transparent_82%,#4a88ff_94%,#fff_98%,#4a88ff_102%,transparent_118%)]",
        className,
      )}
      {...props}
      ref={canvas}
    />
  );
};
