"use client";

import { useRef } from "react";
import type { ComponentProps, PointerEvent } from "react";
import { motion, useMotionValue, useTransform } from "motion/react";
import { cn } from "cn";

import { curveXAt, describeLight } from "./curve";
import type { Point } from "./curve";
import type { DitherLook } from "./dither";
import { MarkCanvas } from "./mark-canvas";
import { MarkHandle } from "./mark-handle";
import { readCurve } from "./use-mark-motion";
import type { HandleName, MarkControls } from "./use-mark-motion";

const CALLOUT_Y = 21;

const THRESHOLD_Y = 74;

const NOTE =
  "pointer-events-none absolute flex -translate-y-1/2 flex-col bg-(--mark-ink) [font-family:JetBrains_Mono,SF_Mono,ui-monospace,monospace] text-[9.6px] leading-[1.35] tracking-[0.05em] whitespace-nowrap uppercase @4xl/sheet:flex-row @4xl/sheet:gap-[1ch]";

const isHeld = (event: PointerEvent<HTMLElement>) =>
  event.currentTarget.hasPointerCapture(event.pointerId);

interface MarkStageProps {
  guides: boolean;
  look: DitherLook;
  mark: MarkControls;
}

/** The large mark: drag anywhere on it to move the light, or a square handle to bend the curve. */
export const MarkStage = ({
  guides,
  look,
  mark,
  className,
  ...props
}: MarkStageProps & Omit<ComponentProps<"div">, keyof MarkStageProps | "ref">) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const grab = useRef<Point>({ x: 0, y: 0 });
  const coverage = useMotionValue(0);

  const {
    hold,
    moveHandle,
    moveLight,
    nudgeLight,
    reset,
    resetLight,
    setDragging,
    throwLight,
    values,
  } = mark;

  const { ax, ay, bx, by, lightX, lightY } = values;

  const curvePath = useTransform(() => {
    const [a, b] = readCurve(values);

    return `M50 0C${String(a.x)} ${String(a.y)} ${String(b.x)} ${String(b.y)} 50 100`;
  });

  const arms = useTransform(() => {
    const [a, b] = readCurve(values);

    return `M50 0L${String(a.x)} ${String(a.y)}M50 100L${String(b.x)} ${String(b.y)}`;
  });

  const calloutX = useTransform(() => curveXAt(readCurve(values), CALLOUT_Y));

  const coordinates = useTransform(() => {
    const [a, b] = readCurve(values);
    const pair = ({ x, y }: Point) => `${String(Math.round(x))},${String(Math.round(y))}`;

    return `[${pair(a)} ${pair(b)}]`;
  });

  const litShare = useTransform(
    coverage,
    (value) => `[${String(Math.round(value * 100)).padStart(2, "0")}%]`,
  );

  const markerX = useTransform(lightX, (value) => (value + 1) * 50);
  const markerY = useTransform(lightY, (value) => (value + 1) * 50);
  const readLight = () => describeLight({ x: lightX.get(), y: lightY.get() });

  const toGrid = (event: PointerEvent<HTMLElement>) => {
    const rect = boxRef.current?.getBoundingClientRect();

    return rect && rect.width > 0
      ? {
          x: ((event.clientX - rect.left) / rect.width) * 100,
          y: ((event.clientY - rect.top) / rect.height) * 100,
        }
      : { x: 50, y: 50 };
  };

  const shine = (event: PointerEvent<HTMLElement>) => {
    const { x, y } = toGrid(event);

    moveLight({ x: x / 50 - 1, y: y / 50 - 1 });
  };

  const handleFor = (handle: HandleName) => {
    const [x, y] = handle === "a" ? [ax, ay] : [bx, by];

    return (
      <MarkHandle
        data-slot="dithered-mark-handle"
        label={`Curve control point ${handle === "a" ? "one" : "two"}`}
        describe={() => `${String(Math.round(x.get()))}, ${String(Math.round(y.get()))}`}
        x={x}
        y={y}
        onNudge={(step) => {
          hold();
          moveHandle(handle, { x: x.get() + step.x, y: y.get() + step.y });
        }}
        onReset={() => {
          hold();
          reset();
        }}
      >
        <div
          className="group absolute -top-5 -left-5 grid size-10 cursor-grab touch-none place-items-center outline-offset-[-8px] outline-(--mark-paper) peer-focus-visible:outline-2 active:cursor-grabbing"
          onDoubleClick={(event) => {
            event.stopPropagation();
            hold();
            reset();
          }}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) {
              return;
            }

            const point = toGrid(event);

            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
            grab.current = { x: point.x - x.get(), y: point.y - y.get() };
            setDragging(true);
          }}
          onPointerEnter={() => {
            hold(1600);
          }}
          onPointerMove={(event) => {
            event.stopPropagation();

            if (isHeld(event)) {
              const point = toGrid(event);

              moveHandle(handle, { x: point.x - grab.current.x, y: point.y - grab.current.y });
            }
          }}
          onLostPointerCapture={() => {
            setDragging(false);
          }}
        >
          <span className="size-[7px] border border-(--mark-paper) bg-(--mark-ink) shadow-[0_0_0_3px_var(--mark-ink)] transition-transform duration-150 ease-out group-hover:scale-150 group-active:scale-150 group-active:bg-(--mark-paper)" />
        </div>
      </MarkHandle>
    );
  };

  return (
    <div
      {...props}
      ref={boxRef}
      data-slot="dithered-mark-stage"
      className={cn(
        "relative aspect-square cursor-crosshair touch-none [container-type:inline-size]",
        className,
      )}
      onDoubleClick={() => {
        hold();
        resetLight();
      }}
      onPointerDown={(event) => {
        if (event.isPrimary && event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
          shine(event);
        }
      }}
      onPointerMove={(event) => {
        if (isHeld(event)) {
          shine(event);
        }
      }}
      onPointerUp={throwLight}
      onLostPointerCapture={() => {
        setDragging(false);
      }}
    >
      <div className="absolute inset-[-14%]" />
      <MarkCanvas
        look={look}
        outline={0.22}
        values={values}
        coverage={coverage}
        className="pointer-events-none relative"
      />
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
        fill="none"
        stroke="currentColor"
      >
        {guides && (
          <>
            <motion.path d={curvePath} vectorEffect="non-scaling-stroke" className="opacity-30" />
            <motion.path
              d={arms}
              vectorEffect="non-scaling-stroke"
              stroke="var(--mark-ink)"
              strokeWidth={3}
            />
            <motion.path
              d={arms}
              vectorEffect="non-scaling-stroke"
              strokeDasharray="2 3"
              className="opacity-70"
            />
          </>
        )}
        <motion.line
          x1={-10}
          x2={calloutX}
          y1={CALLOUT_Y}
          y2={CALLOUT_Y}
          vectorEffect="non-scaling-stroke"
          className="opacity-40"
        />
        <line
          x1={82}
          x2={92}
          y1={THRESHOLD_Y}
          y2={THRESHOLD_Y}
          vectorEffect="non-scaling-stroke"
          className="opacity-40"
        />
      </svg>

      <div className={cn(NOTE, "top-[21%] left-[-22%] pr-2 @4xl/sheet:left-[-14%]")}>
        <span>Cubic bezier</span>
        <motion.span>{coordinates}</motion.span>
      </div>
      <div
        className={cn(
          NOTE,
          "top-[74%] left-[92%] w-min whitespace-normal pl-2 @4xl/sheet:w-auto @4xl/sheet:whitespace-nowrap",
        )}
      >
        <span>Stochastic threshold</span>
        <motion.span>{litShare}</motion.span>
      </div>

      {guides && handleFor("a")}
      {guides && handleFor("b")}
      <MarkHandle
        data-slot="dithered-mark-light"
        className="pointer-events-none"
        label="Light"
        describe={readLight}
        x={markerX}
        y={markerY}
        onNudge={(step) => {
          hold();
          nudgeLight({ x: step.x * 0.08, y: step.y * 0.08 });
        }}
        onReset={() => {
          hold();
          resetLight();
        }}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="absolute -top-3 -left-3 size-6 rounded-full outline-offset-2 outline-(--mark-paper) peer-focus-visible:outline-2"
        >
          <circle cx="12" cy="12" r="7.5" fill="var(--mark-ink)" stroke="currentColor" />
          <path d="M12 0.5V23.5M0.5 12H23.5" stroke="currentColor" />
        </svg>
      </MarkHandle>
    </div>
  );
};
