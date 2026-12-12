"use client";

import { useCallback, useMemo, createContext, use, useRef, useState } from "react";
import type { ComponentProps, PointerEvent } from "react";
import type { MotionValue } from "motion/react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { cn } from "cn";

const SCREEN_WIDTH = 380;
const SCREEN_HEIGHT = 520;
const PEEK = 220;
const EXIT = SCREEN_WIDTH + 48;
const ARROW_SIZE = 40;

const project = (velocity: number) => ((velocity / 1000) * 0.995) / (1 - 0.995);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

interface Grab {
  pointerId: number;
  originX: number;
  originOffset: number;
  originY: number;
  top: number;
  unit: number;
}

const records = [
  { artist: "Umi Ito", name: "Sea Glass", color: "#85c8e8" },
  { artist: "Jules Leroy", name: "Soft Focus", color: "#f8bbd3" },
  { artist: "The Shapes", name: "Stereo Club", color: "#fd6331" },
  { artist: "Ray Milton", name: "Blue Hour", color: "#cec653" },
];

const Sleeve = ({ color, turn }: { color: string; turn: number }) => (
  <svg aria-hidden viewBox="0 0 240 240" className="size-full" style={{ background: color }}>
    <g transform={`rotate(${turn * 45} 120 120)`}>
      {Array.from({ length: 17 }, (_, n) => n + 1).map((n) => (
        <ellipse
          key={n}
          cx={120 + 50 * Math.sin(n * 0.32)}
          cy={n * 11 + 21}
          rx="64"
          ry="25"
          fill="#181815"
          stroke={color}
          strokeWidth="2"
        />
      ))}
    </g>
  </svg>
);

export interface PredictiveBackProps {
  /** Color of the opening record sleeve and edge handle. */
  accent?: string;
  /** Show the floating back arrow that follows the finger. */
  arrow?: boolean;
  /** Spring-back bounce when a peek is cancelled. */
  bounce?: number;
  /** Drag distance in screen px (velocity-projected) that commits the back. */
  commitAt?: number;
  /** How dark the previous screen starts behind the peek, 0 to 1. */
  dim?: number;
  /** Width in screen px of the left-edge zone that starts the gesture. */
  edgeWidth?: number;
  /** Helper text at the bottom of the detail screen. */
  hint?: string;
  /** Scale the detail screen shrinks to over the peek. */
  peekScale?: number;
  /** Settle spring duration in seconds. */
  settleDuration?: number;
  /** Title of the opening record. */
  title?: string;
}

const PredictiveBackContext = createContext<
  | (Pick<Required<PredictiveBackProps>, "accent" | "hint"> & {
      album: (typeof records)[number];
      albums: typeof records;
      detailScale: MotionValue<number>;
      homeDim: MotionValue<number>;
      homeScale: MotionValue<number>;
      homeX: MotionValue<number>;
      lift: MotionValue<number>;
      offset: MotionValue<number>;
      screen: "detail" | "home";
      selected: number;
      setScreen: (screen: "detail" | "home") => void;
      setSelected: (index: number) => void;
      settle: (target: number, velocity: number) => void;
    })
  | null
>(null);

const usePredictiveBack = () => {
  const context = use(PredictiveBackContext);

  if (!context) {
    throw new Error("PredictiveBack parts must be used within PredictiveBack.");
  }

  return context;
};

export const PredictiveBack = ({
  children,
  accent = "#fd6331",
  arrow: showArrow = true,
  bounce = 0.15,
  commitAt = 110,
  dim = 0.6,
  edgeWidth = 28,
  hint = "Drag from the left edge",
  peekScale = 0.86,
  settleDuration = 0.36,
  title = "Stereo Club",
  className,
  ...props
}: PredictiveBackProps & Omit<ComponentProps<"div">, keyof PredictiveBackProps>) => {
  const [screen, setScreen] = useState<"detail" | "home">("detail");
  const reduced = useReducedMotion() ?? false;
  const grabRef = useRef<Grab | null>(null);

  const offset = useMotionValue(0);
  const lift = useMotionValue(0);
  const arrow = useMotionValue(0);
  const arrowY = useMotionValue(SCREEN_HEIGHT / 2);

  const detailScale = useTransform(offset, [0, PEEK], [1, peekScale]);
  const homeScale = useTransform(offset, [0, EXIT], [0.92, 1]);
  const homeX = useTransform(offset, [0, EXIT], [-20, 0]);
  const homeDim = useTransform(offset, [0, EXIT], [dim, 0]);

  const arrowX = useTransform(arrow, [0, PEEK], [-ARROW_SIZE, 18]);
  const arrowOpacity = useTransform(arrow, [0, 24], [0, 1]);
  const armed = useTransform(arrow, [0, commitAt - 1, commitAt], [0.55, 0.9, 1.12]);
  const arrowScale = useSpring(armed, { damping: 18, stiffness: 520 });

  const arrowFill = useTransform(
    arrow,
    [commitAt - 1, commitAt],
    ["rgba(255,255,255,0.16)", "rgba(255,255,255,1)"],
  );

  const arrowInk = useTransform(arrow, [commitAt - 1, commitAt], ["#ffffff", "#0b0c10"]);
  const arrowTop = useTransform(arrowY, (y) => y - ARROW_SIZE / 2);

  const settle = useCallback(
    (target: number, velocity: number) => {
      const done = () => {
        if (target === EXIT) {
          setScreen("home");
        }
      };

      if (reduced) {
        offset.jump(target);
        lift.jump(0);
        done();

        return;
      }

      void animate(lift, 0, { bounce: 0, type: "spring", visualDuration: settleDuration * 0.83 });
      void animate(offset, target, {
        bounce: target === 0 ? bounce : 0,
        onComplete: done,
        type: "spring",
        velocity,
        visualDuration: settleDuration,
      });
    },
    [reduced, offset, lift, bounce, settleDuration],
  );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const unit = rect.width / SCREEN_WIDTH;
    const localX = (event.clientX - rect.left) / unit;
    const onButton = event.target instanceof Element && event.target.closest("button") !== null;
    const inFlight = offset.isAnimating();
    const fromEdge = screen === "detail" && localX < edgeWidth && !onButton;

    if (!inFlight && !fromEdge) {
      return;
    }

    offset.stop();
    lift.stop();
    arrow.stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    const y = clamp((event.clientY - rect.top) / unit, 90, SCREEN_HEIGHT - 90);
    grabRef.current = {
      originOffset: offset.get(),
      originX: event.clientX,
      originY: y,
      pointerId: event.pointerId,
      top: rect.top,
      unit,
    };
    arrowY.set(y);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const grab = grabRef.current;

    if (!grab || grab.pointerId !== event.pointerId) {
      return;
    }

    const next = clamp(grab.originOffset + (event.clientX - grab.originX) / grab.unit, 0, EXIT);
    const y = clamp((event.clientY - grab.top) / grab.unit, 90, SCREEN_HEIGHT - 90);
    offset.set(next);
    arrow.set(next);
    arrowY.set(y);
    lift.set((y - grab.originY) * 0.12);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const grab = grabRef.current;

    if (!grab || grab.pointerId !== event.pointerId) {
      return;
    }

    grabRef.current = null;
    const velocity = offset.getVelocity();
    const commit = offset.get() + project(velocity) > commitAt;

    if (reduced) {
      arrow.jump(0);
    } else {
      void animate(arrow, 0, { bounce: 0, type: "spring", visualDuration: 0.22 });
    }

    settle(commit ? EXIT : 0, velocity);
  };

  const [selected, setSelected] = useState(2);

  const albums = useMemo(
    () =>
      records.map((record, n) => (n === 2 ? { ...record, color: accent, name: title } : record)),
    [accent, title],
  );

  const album = useMemo(
    () => albums[selected] ?? { name: title, color: accent, artist: "The Shapes" },
    [albums, selected, accent, title],
  );

  const context = useMemo(
    () => ({
      accent,
      album,
      albums,
      detailScale,
      hint,
      homeDim,
      homeScale,
      homeX,
      lift,
      offset,
      screen,
      selected,
      setScreen,
      setSelected,
      settle,
    }),
    [
      accent,
      album,
      albums,
      detailScale,
      hint,
      homeDim,
      homeScale,
      homeX,
      lift,
      offset,
      screen,
      selected,
      setScreen,
      setSelected,
      settle,
    ],
  );

  return (
    <div
      {...props}
      data-slot="predictive-back"
      className={cn(
        "relative overflow-hidden w-[380px] h-[520px] bg-black rounded-[24px] shadow-xl",
        className,
      )}
    >
      <PredictiveBackContext value={context}>
        <div
          className="absolute inset-0 touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            if (grabRef.current) {
              grabRef.current = null;
              arrow.jump(0);
              settle(0, 0);
            }
          }}
        >
          {children ?? (
            <>
              <PredictiveBackHome />
              <PredictiveBackDetail />
            </>
          )}

          {showArrow && (
            <motion.div
              aria-hidden="true"
              style={{
                backgroundColor: arrowFill,
                color: arrowInk,
                height: ARROW_SIZE,
                opacity: arrowOpacity,
                scale: arrowScale,
                width: ARROW_SIZE,
                x: arrowX,
                y: arrowTop,
              }}
              className="pointer-events-none absolute top-0 left-0 z-40 grid place-items-center rounded-full shadow-lg shadow-black/40 backdrop-blur-md"
            >
              <ArrowLeft className="size-[18px]" />
            </motion.div>
          )}
        </div>
      </PredictiveBackContext>
    </div>
  );
};

export const PredictiveBackHome = ({
  className,
  children,
  style,
  ...props
}: Omit<ComponentProps<typeof motion.div>, "children"> &
  Pick<ComponentProps<"div">, "children">) => {
  const { screen, homeScale, homeX, albums, setSelected, setScreen, settle, homeDim } =
    usePredictiveBack();

  return (
    <motion.div
      {...props}
      data-slot="predictive-back-home"
      aria-hidden={screen === "detail"}
      style={{ scale: homeScale, x: homeX, ...style }}
      className={cn("absolute inset-0 bg-[#262521] p-6 text-[#fff9e5]", className)}
      inert={screen === "detail"}
    >
      {children ?? (
        <>
          <h2 className="mb-4 text-4xl font-medium tracking-tight">On rotation</h2>
          {albums.map((record, n) => (
            <ButtonPrimitive
              data-slot="predictive-back-item"
              key={record.artist}
              type="button"
              className="flex w-full items-center gap-4 border-t border-white/15 py-3 text-left hover:bg-white/5"
              onClick={() => {
                setSelected(n);
                setScreen("detail");
                settle(0, 0);
              }}
            >
              <span className="size-[74px]">
                <Sleeve color={record.color} turn={n} />
              </span>
              <span className="flex-1 text-lg">
                {record.name}
                <span className="block text-sm opacity-70">{record.artist}</span>
              </span>
              <ChevronRight />
            </ButtonPrimitive>
          ))}
        </>
      )}
      <motion.div
        aria-hidden="true"
        style={{ opacity: homeDim }}
        className="pointer-events-none absolute inset-0 bg-black"
      />
    </motion.div>
  );
};

export const PredictiveBackDetail = ({
  className,
  children,
  style,
  ...props
}: ComponentProps<typeof motion.article>) => {
  const { screen, detailScale, offset, lift, settle, selected, album, hint, accent } =
    usePredictiveBack();

  return (
    <motion.article
      {...props}
      data-slot="predictive-back-detail"
      aria-hidden={screen === "home"}
      style={{ scale: detailScale, x: offset, y: lift, ...style }}
      className={cn(
        "absolute inset-0 overflow-hidden rounded-[22px] bg-[#f8f4e5] p-6 text-[#181815] shadow-xl",
        className,
      )}
      inert={screen === "home"}
    >
      {children ?? (
        <>
          <ButtonPrimitive
            data-slot="predictive-back-back"
            type="button"
            aria-label="Back"
            onClick={() => {
              settle(EXIT, 0);
            }}
            className="flex items-center gap-1 text-sm"
          >
            <ChevronLeft size={18} />
            On rotation
          </ButtonPrimitive>
          <div className="mt-5 aspect-square shadow-md">
            <Sleeve color={album.color} turn={selected} />
          </div>
          <h2 className="mt-4 text-4xl font-black tracking-[-.055em]">{album.name}</h2>
          <p>{album.artist}</p>
          <p className="absolute bottom-4 left-6 text-xs opacity-65">{hint}</p>
          <span
            className="absolute top-1/2 left-1 h-14 w-1 rounded-full"
            style={{ background: accent }}
          />
        </>
      )}
    </motion.article>
  );
};
