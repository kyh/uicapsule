"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps, PointerEvent } from "react";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import type { Performer } from "./performer";
import type { Take } from "./take";

import { LaneSlider } from "./lane-slider";
import { useGlide } from "./use-lane";

const INSET = 2.7;
const KEY_STEP = 0.03;
const TRAIL_WIDTH = 9;

const NUDGES = new Map([
  ["ArrowDown", { x: 0, y: -KEY_STEP }],
  ["ArrowLeft", { x: -KEY_STEP, y: 0 }],
  ["ArrowRight", { x: KEY_STEP, y: 0 }],
  ["ArrowUp", { x: 0, y: KEY_STEP }],
]);

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const across = (share: number) =>
  `calc(${String(INSET)}em + (100% - ${String(INSET * 2)}em) * ${String(share)})`;

interface TrailPoint {
  time: number;
  x: number;
  y: number;
}

interface XyPadProps {
  color: string;
  labels: readonly [x: string, y: string];
  performer: Performer;
  /** Rendered pixels per design pixel. */
  scale: number;
  take: Take;
  /** Seconds the puck's trail stays lit. */
  trail: number;
}

export const XyPad = ({
  color,
  labels,
  performer,
  scale,
  take,
  trail,
  className,
  ...props
}: XyPadProps & Omit<ComponentProps<"div">, keyof XyPadProps>) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { x, y } = performer.values;
  const puckX = useGlide(x, 210, 19);
  const puckY = useGlide(y, 210, 19);
  const left = useTransform(() => across(puckX.get()));
  const top = useTransform(() => across(1 - puckY.get()));
  const aimLeft = useTransform(() => across(x.get()));
  const aimTop = useTransform(() => across(1 - y.get()));

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) {
      return () => null;
    }

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const density = Math.min(3, devicePixelRatio);
    const inset = INSET * 10 * scale;
    const points: TrailPoint[] = [];
    let frame = 0;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.scale(density, density);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = color;
    context.fillStyle = color;

    const place = (shareX: number, shareY: number) => ({
      x: inset + (width - inset * 2) * shareX,
      y: inset + (height - inset * 2) * (1 - shareY),
    });

    const drawTake = () => {
      context.beginPath();

      for (const [index, point] of take.lanes.x.entries()) {
        const at = place(point.value, take.lanes.y[index]?.value ?? 0.5);
        context.lineTo(at.x, at.y);
      }

      context.globalAlpha = 0.16;
      context.lineWidth = scale;
      context.stroke();
    };

    const drawTrail = (now: number) => {
      const edges = points.map((point, index) => {
        const before = points[index - 1] ?? point;
        const after = points[index + 1] ?? point;
        const heading = Math.atan2(after.y - before.y, after.x - before.x) + Math.PI / 2;
        const life = Math.max(0, 1 - (now - point.time) / (trail * 1000));
        const reach = life * TRAIL_WIDTH * scale;

        return { side: { x: Math.cos(heading) * reach, y: Math.sin(heading) * reach }, point };
      });

      context.beginPath();

      for (const { side, point } of edges) {
        context.lineTo(point.x + side.x, point.y + side.y);
      }

      for (const { side, point } of edges.toReversed()) {
        context.lineTo(point.x - side.x, point.y - side.y);
      }

      context.globalAlpha = 0.5;
      context.fill();
    };

    const draw = (now: number) => {
      const at = place(puckX.get(), puckY.get());
      const last = points.at(-1);
      frame = 0;

      if (trail > 0 && (last?.x !== at.x || last.y !== at.y)) {
        points.push({ ...at, time: now });
      }

      context.clearRect(0, 0, width, height);
      drawTake();

      while (points[0] && now - points[0].time > trail * 1000) {
        points.shift();
      }

      drawTrail(now);

      if (points.length > 0) {
        frame = requestAnimationFrame(draw);
      }
    };

    const leave = () => {
      if (trail > 0) {
        frame ||= requestAnimationFrame(draw);
      }
    };

    draw(performance.now());
    const stops = [puckX.on("change", leave), puckY.on("change", leave)];

    return () => {
      cancelAnimationFrame(frame);

      for (const stop of stops) {
        stop();
      }
    };
  }, [color, puckX, puckY, scale, take, trail]);

  const follow = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const inset = INSET * 10 * scale;
    performer.move("x", clamp((event.clientX - box.left - inset) / (box.width - inset * 2)));
    performer.move("y", clamp(1 - (event.clientY - box.top - inset) / (box.height - inset * 2)));
  };

  const release = () => {
    performer.letGo("x");
    performer.letGo("y");
  };

  return (
    <div
      data-slot="midi-controller-xy"
      {...props}
      className={cn("group/xy relative", className)}
      onKeyDownCapture={(event) => {
        const nudge = NUDGES.get(event.key);

        if (nudge) {
          event.preventDefault();
          event.stopPropagation();
          performer.grab("x");
          performer.grab("y");
          performer.move("x", x.get() + nudge.x);
          performer.move("y", y.get() + nudge.y);
        }
      }}
      onKeyUpCapture={release}
    >
      <LaneSlider label={labels[0]} lane="x" performer={performer} />
      <LaneSlider label={labels[1]} lane="y" performer={performer} />
      <div
        className="absolute inset-0 cursor-crosshair touch-none overflow-hidden rounded-[1.2em] border border-black bg-[radial-gradient(circle_at_center,#222,#111)] group-has-[input:focus-visible]/xy:outline-2 group-has-[input:focus-visible]/xy:outline-offset-2 group-has-[input:focus-visible]/xy:outline-white/80"
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId);
            performer.grab("x");
            performer.grab("y");
            follow(event);
          }
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            follow(event);
          }
        }}
        onLostPointerCapture={release}
      >
        <motion.span
          aria-hidden
          className="absolute size-44 -translate-1/2 rounded-full"
          style={{
            backgroundImage: `radial-gradient(circle, color-mix(in oklab, ${color} 30%, transparent), transparent 70%)`,
            left,
            opacity: "min(1, var(--glow))",
            top,
          }}
        />
        <span
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(rgb(0_0_0/0.34)_1px,transparent_1px),linear-gradient(90deg,rgb(0_0_0/0.34)_1px,transparent_1px)] bg-size-[2em_2em]"
        />
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
        <motion.span
          aria-hidden
          className="absolute size-1.5 -translate-1/2 rounded-full bg-white/70"
          style={{ left: aimLeft, top: aimTop }}
        />
        <motion.span
          aria-hidden
          className="absolute size-12 -translate-1/2 rounded-full border border-black/50"
          style={{
            backgroundImage: `radial-gradient(circle at 30% 30%, ${color}, color-mix(in oklab, ${color} 52%, #101a1d))`,
            boxShadow: `0 0.4em 0.8em rgb(0 0 0 / 0.5), inset 0 0.2em 0.4em rgb(255 255 255 / 0.4), inset 0 -0.2em 0.4em rgb(0 0 0 / 0.4), 0 0 calc(1.5em * var(--glow)) color-mix(in oklab, ${color} 60%, transparent)`,
            left,
            top,
          }}
        >
          <span className="absolute top-1/2 left-1/2 size-3 -translate-1/2 rounded-full bg-black/20 shadow-[inset_0_1px_0.2em_rgb(0_0_0/0.6)]" />
        </motion.span>
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[1.2em] shadow-[inset_0_0_1.5em_rgb(0_0_0/0.9)]"
        />
      </div>
    </div>
  );
};
