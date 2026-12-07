"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, FC } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import type { Transition } from "motion/react";
import { cn } from "cn";

const noop = () => null;

const TRACK_WIDTH = 572;
const INSTANT: Transition = { duration: 0 };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

const hexToRgb = (hex: string) =>
  [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ] satisfies [number, number, number];

const mixHex = (a: string, b: string, u: number) => {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);

  return `rgb(${String(Math.round(lerp(ar, br, u)))},${String(Math.round(lerp(ag, bg, u)))},${String(Math.round(lerp(ab, bb, u)))})`;
};

interface SkyStop {
  t: number;
  top: string;
  horizon: string;
  light: number;
}

const SKY: SkyStop[] = [
  { horizon: "#0c1233", light: 0.1, t: 0, top: "#04061a" },
  { horizon: "#e2814f", light: 0.45, t: 0.2, top: "#1d2a5e" },
  { horizon: "#bcd9f2", light: 0.95, t: 0.32, top: "#3f7fd4" },
  { horizon: "#d6ecfa", light: 1, t: 0.5, top: "#3b8fe2" },
  { horizon: "#f2b263", light: 0.85, t: 0.68, top: "#4a72c4" },
  { horizon: "#d4543a", light: 0.4, t: 0.8, top: "#251d4f" },
  { horizon: "#0c1233", light: 0.1, t: 1, top: "#04061a" },
];

const skyAt = (t: number) => {
  const clamped = clamp01(t);
  let upper = SKY.length - 1;

  for (let i = 1; i < SKY.length; i += 1) {
    if ((SKY[i]?.t ?? 1) >= clamped) {
      upper = i;
      break;
    }
  }

  const a = SKY[upper - 1];
  const b = SKY[upper];

  if (!a || !b) {
    return { horizon: "#000000", light: 0, top: "#000000" };
  }

  const u = b.t === a.t ? 0 : (clamped - a.t) / (b.t - a.t);

  return {
    horizon: mixHex(a.horizon, b.horizon, u),
    light: lerp(a.light, b.light, u),
    top: mixHex(a.top, b.top, u),
  };
};

const orbAt = (t: number) => {
  const day = t >= 0.25 && t <= 0.79;
  const u = day ? (t - 0.25) / 0.54 : ((t + 1 - 0.79) % 1) / 0.46;

  return {
    day,
    x: lerp(8, 92, u),
    y: 78 - Math.sin(u * Math.PI) * 58,
  };
};

const timeLabel = (t: number) => {
  const minutes = Math.round(clamp01(t) * 24 * 60) % (24 * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
};

const Frame: FC<{ t: number }> = ({ t }) => {
  const sky = skyAt(t);
  const orb = orbAt(t);

  return (
    <div
      className="relative size-full overflow-hidden"
      style={{
        background: `linear-gradient(to bottom, ${sky.top} 0%, ${sky.horizon} 78%, ${sky.horizon} 100%)`,
      }}
    >
      <div
        className="absolute rounded-full"
        style={{
          aspectRatio: "1",
          background: orb.day
            ? "radial-gradient(circle, #fff7db 30%, #ffd76a 60%, transparent 72%)"
            : "radial-gradient(circle, #e8edf5 38%, #b9c4d8 55%, transparent 66%)",
          left: `${String(orb.x)}%`,
          opacity: orb.day ? 1 : 0.9,
          top: `${String(orb.y)}%`,
          transform: "translate(-50%, -50%)",
          width: "14%",
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[46%]"
        style={{
          background: mixHex("#0a0f1e", "#31543c", sky.light),
          clipPath:
            "polygon(0 58%, 16% 30%, 34% 52%, 52% 18%, 70% 46%, 86% 28%, 100% 50%, 100% 100%, 0 100%)",
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[30%]"
        style={{
          background: mixHex("#060a14", "#1d3527", sky.light),
          clipPath:
            "polygon(0 40%, 22% 68%, 40% 34%, 62% 66%, 80% 40%, 100% 62%, 100% 100%, 0 100%)",
        }}
      />
    </div>
  );
};

interface TrackProps {
  accent: string;
  frameCount: number;
  headT: number;
  playedT: number;
  scrubbing: boolean;
  spring: Transition;
}

const Track: FC<TrackProps> = ({ accent, frameCount, headT, playedT, scrubbing, spring }) => {
  const strip = useMemo(
    () => Array.from({ length: frameCount }, (_, i) => (i + 0.5) / frameCount),
    [frameCount],
  );

  return (
    <>
      <motion.div
        animate={{ height: scrubbing ? 40 : 5 }}
        initial={false}
        transition={spring}
        className="relative flex w-full gap-[2px] overflow-hidden rounded-md bg-white/12"
      >
        {strip.map((t) => (
          <motion.div
            key={t}
            animate={{ opacity: scrubbing ? 1 : 0 }}
            initial={false}
            className="h-full flex-1"
          >
            <Frame t={t} />
          </motion.div>
        ))}
        <div
          className="absolute inset-y-0 left-0"
          style={{
            backgroundColor: `color-mix(in srgb, ${accent} 85%, transparent)`,
            opacity: scrubbing ? 0 : 1,
            width: `${String(playedT * 100)}%`,
          }}
        />
        <div
          className="absolute inset-y-0 right-0 bg-black/45"
          style={{
            opacity: scrubbing ? 1 : 0,
            width: `${String((1 - headT) * 100)}%`,
          }}
        />
      </motion.div>
      <motion.div
        animate={{ height: scrubbing ? 52 : 13, width: scrubbing ? 3 : 13 }}
        initial={false}
        transition={spring}
        className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-md shadow-black/60"
        style={{ backgroundColor: accent, left: `${String(headT * 100)}%` }}
      />
    </>
  );
};

export interface SeekFilmstripProps {
  /** Caption over the video. */
  title?: string;
  /** Seconds one full day takes to play back. */
  loopSeconds?: number;
  /** Preview frames in the raised filmstrip. */
  frameCount?: number;
  /** Width in px of the hover preview; height follows at 16:9. */
  previewWidth?: number;
  /** Initial playhead position, 0–1 of the day. Read on mount. */
  startTime?: number;
  /** Start playing on mount (still respects reduced motion). */
  autoplay?: boolean;
  /** Black overlay opacity on the video while scrubbing. */
  scrubDim?: number;
  /** Playhead, progress fill and preview ring color. */
  accent?: string;
  /** Player chrome background. */
  panelColor?: string;
  /** Spring stiffness for the track and playhead morph. */
  stiffness?: number;
  /** Spring damping for the track and playhead morph. */
  damping?: number;
}

export const SeekFilmstrip = ({
  title = "One Day — timelapse",
  loopSeconds = 48,
  frameCount = 12,
  previewWidth = 176,
  startTime = 0.3,
  autoplay = true,
  scrubDim = 0.3,
  accent = "#ffffff",
  panelColor = "#0a1122",
  stiffness = 420,
  damping = 32,
  className,
  style,
  ...props
}: SeekFilmstripProps & Omit<ComponentProps<"div">, keyof SeekFilmstripProps>) => {
  const [playedT, setPlayedT] = useState(() => clamp01(startTime));
  const [playChoice, setPlayChoice] = useState<boolean | null>(null);
  const reduced = useReducedMotion() ?? false;
  const playing = playChoice ?? (autoplay && !reduced);
  const previewHeight = Math.round((previewWidth * 9) / 16);

  const [scrubT, setScrubT] = useState<number | null>(null);
  const scrubbing = scrubT !== null;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const wasPlayingRef = useRef(false);

  useEffect(() => {
    if (!playing || scrubbing) {
      return noop;
    }

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPlayedT((current) => (current + dt / loopSeconds) % 1);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
    };
  }, [loopSeconds, playing, scrubbing]);

  const tFromPointer = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();

    if (!rect) {
      return 0;
    }

    return clamp01((clientX - rect.left) / rect.width);
  };

  const endScrub = (commitT: number | null) => {
    if (commitT !== null) {
      setPlayedT(commitT);
    }

    setScrubT(null);
    setPlayChoice(wasPlayingRef.current);
  };

  const headT = scrubT ?? playedT;

  const previewLeft = Math.min(
    TRACK_WIDTH - previewWidth,
    Math.max(0, headT * TRACK_WIDTH - previewWidth / 2),
  );

  const spring: Transition = reduced ? INSTANT : { damping, stiffness, type: "spring" };

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-slot="seek-filmstrip"
        className={cn(
          "w-[620px] overflow-hidden rounded-3xl shadow-2xl shadow-black/60 ring-1 ring-white/10 select-none",
          className,
        )}
        style={{ backgroundColor: panelColor, ...style }}
        {...props}
      >
        <div className="relative h-[300px]">
          <Frame t={playedT} />
          <motion.div
            aria-hidden
            animate={{ opacity: scrubbing ? scrubDim : 0 }}
            className="pointer-events-none absolute inset-0 bg-black"
          />
          <div className="absolute top-4 left-5 text-[12px] font-medium text-white/85 drop-shadow">
            {title}
          </div>
        </div>

        <div className="px-6 pt-4 pb-5">
          <div className="relative" style={{ width: TRACK_WIDTH }}>
            <AnimatePresence>
              {scrubT !== null && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 6 }}
                  transition={spring}
                  className="pointer-events-none absolute bottom-[calc(100%+10px)] z-10 origin-bottom overflow-hidden rounded-lg shadow-2xl shadow-black/70"
                  style={{
                    height: previewHeight,
                    left: previewLeft,
                    outline: `2px solid ${accent}`,
                    width: previewWidth,
                  }}
                >
                  <Frame t={scrubT} />
                  <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded bg-black/60 px-1.5 py-px text-[11px] font-medium text-white tabular-nums">
                    {timeLabel(scrubT)}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            <div
              ref={trackRef}
              className="relative flex h-[44px] cursor-pointer touch-none items-center"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                wasPlayingRef.current = playing;
                setPlayChoice(false);
                setScrubT(tFromPointer(event.clientX));
              }}
              onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  setScrubT(tFromPointer(event.clientX));
                }
              }}
              onPointerUp={(event) => {
                endScrub(tFromPointer(event.clientX));
              }}
              onPointerCancel={() => {
                endScrub(null);
              }}
            >
              <Track
                accent={accent}
                frameCount={frameCount}
                headT={headT}
                playedT={playedT}
                scrubbing={scrubbing}
                spring={spring}
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between">
            <span className="text-[12px] font-medium text-white/70 tabular-nums">
              {timeLabel(playedT)}
            </span>
            <button
              type="button"
              onClick={() => {
                setPlayChoice(!playing);
              }}
              className="rounded-full bg-white/10 px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-white/15"
            >
              {playing ? "Pause" : "Play"}
            </button>
            <span className="text-[12px] text-white/35 tabular-nums">24:00</span>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
};
