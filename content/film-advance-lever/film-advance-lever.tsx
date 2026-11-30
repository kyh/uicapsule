"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { AnimationPlaybackControls, MotionValue } from "motion/react";

import { FilmPhoto, photoName } from "./film-photos";

export type AdvanceVariant = "ratchet" | "multi-stroke" | "wind-on" | "snap-through";

export type CameraFinish = "chrome" | "black";

export interface FilmAdvanceLeverProps {
  /** How a partial stroke behaves: `ratchet` resets, `multi-stroke` keeps wound progress, `wind-on` drags the film with the lever, `snap-through` finishes the stroke on release once it passes the point of no return. */
  variant?: AdvanceVariant;
  /** Number of frames on the roll. */
  frames?: number;
  /** Full throw of the lever, in degrees. */
  strokeAngle?: number;
  /** Detent clicks across one full stroke. */
  detents?: number;
  finish?: CameraFinish;
  /** Run a looping ghost-thumb tour until the lever is touched. */
  demo?: boolean;
  onFrameChange?: (frame: number) => void;
}

interface TourToken {
  cancelled: boolean;
  controls: AnimationPlaybackControls | null;
}

const STAGE_W = 640;
const STRIP_H = 180;
const FRAME_W = 176;
const FRAME_H = 118;
const PITCH = 196;
const LEADER_CELLS = 2;
const CAMERA_H = 300;
const PLATE = { h: 124, w: 560, x: 40, y: 46 };
const HUB = { x: 500, y: 132 };
const LEVER_L = 132;
const GAUGE_R = 148;
const COUNTER = { r: 21, x: 410, y: 96 };
const ROW = 26;
const REWIND = { x: 112, y: 104 };

const LEVER_SPRING = { damping: 62, stiffness: 1400 } as const;
const FILM_FOLLOW = { damping: 40, stiffness: 600, type: "spring" } as const;
const LEVER_RETURN = { damping: 34, stiffness: 520, type: "spring" } as const;
const COUNTER_ROLL = { damping: 24, stiffness: 220, type: "spring" } as const;
const REWIND_EASE = [0.45, 0, 0.25, 1] as const;
const SNAP_EASE = [0.55, 0, 1, 0.45] as const;
const SNAP_POINT = 0.6;

const FINISHES = {
  black: {
    arm: "linear-gradient(180deg,#1b1b1d 0%,#5a5a5e 48%,#202022 100%)",
    dial: "#141416",
    engrave: "rgba(255,255,255,0.55)",
    knurl: "repeating-conic-gradient(#4a4a4f 0deg 4deg,#141416 4deg 8deg)",
    plate:
      "repeating-linear-gradient(90deg,rgba(255,255,255,0.025) 0 1px,transparent 1px 3px),linear-gradient(180deg,#3b3b3e 0%,#252527 55%,#19191b 100%)",
    raised: "linear-gradient(180deg,#46464a 0%,#2a2a2d 100%)",
  },
  chrome: {
    arm: "linear-gradient(180deg,#8a8a86 0%,#fbfbf9 46%,#a3a39f 100%)",
    dial: "#1a1a1c",
    engrave: "rgba(20,20,22,0.55)",
    knurl: "repeating-conic-gradient(#f2f2ef 0deg 4deg,#9c9c98 4deg 8deg)",
    plate:
      "repeating-linear-gradient(90deg,rgba(255,255,255,0.18) 0 1px,transparent 1px 3px),linear-gradient(180deg,#f6f6f3 0%,#dcdcd8 45%,#c2c2bd 100%)",
    raised: "linear-gradient(180deg,#fafaf8 0%,#d0d0cb 100%)",
  },
} as const;

const DIAL_SPEEDS = ["B", "1", "4", "15", "60", "250", "1000"];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const wrapDegrees = (value: number) => ((((value + 180) % 360) + 360) % 360) - 180;

const gaugePoint = (theta: number, radius: number) => {
  const rad = ((180 - theta) * Math.PI) / 180;

  return { x: HUB.x + radius * Math.cos(rad), y: HUB.y + radius * Math.sin(rad) };
};

const arcPath = (from: number, to: number, radius: number) => {
  const start = gaugePoint(from, radius);
  const end = gaugePoint(to, radius);
  const large = to - from > 180 ? 1 : 0;

  return `M${start.x.toFixed(2)} ${start.y.toFixed(2)} A${radius} ${radius} 0 ${large} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
};

const detentLag = (wind: number, step: number) => {
  const index = Math.floor(wind / step);
  const fraction = wind / step - index;
  const hold = 0.62;
  const lag = 0.18;

  const eased =
    fraction < hold ? (fraction * lag) / hold : lag + ((fraction - hold) * (1 - lag)) / (1 - hold);

  return (index + eased) * step;
};

const wait = async (ms: number) => {
  await animate(0, 1, { duration: ms / 1000, ease: "linear" });
};

const noop = () => null;

const GaugeDot = ({ live, theta }: { live: MotionValue<number>; theta: number }) => {
  const point = gaugePoint(theta, GAUGE_R);
  const opacity = useTransform(live, (value) => (value >= theta - 0.01 ? 1 : 0.28));
  const scale = useTransform(live, (value) => (value >= theta - 0.01 ? 1.3 : 1));

  return (
    <motion.circle
      cx={point.x}
      cy={point.y}
      r={2.6}
      fill="#f5efe0"
      style={{ opacity, scale, transformBox: "fill-box", transformOrigin: "center" }}
    />
  );
};

const SnapMark = ({
  live,
  strokeAngle,
  theta,
}: {
  live: MotionValue<number>;
  strokeAngle: number;
  theta: number;
}) => {
  const inner = gaugePoint(theta, GAUGE_R - 9);
  const outer = gaugePoint(theta, GAUGE_R + 9);
  const zoneOpacity = useTransform(live, (value) => (value >= theta - 0.01 ? 0.75 : 0.22));
  const tickOpacity = useTransform(live, (value) => (value >= theta - 0.01 ? 1 : 0.5));

  return (
    <g>
      <motion.path
        d={arcPath(theta, strokeAngle, GAUGE_R)}
        fill="none"
        stroke="#ffb547"
        strokeWidth={6}
        strokeLinecap="round"
        style={{ opacity: zoneOpacity }}
      />
      <motion.line
        x1={inner.x}
        y1={inner.y}
        x2={outer.x}
        y2={outer.y}
        stroke="#ffb547"
        strokeWidth={2}
        strokeLinecap="round"
        style={{ opacity: tickOpacity }}
      />
    </g>
  );
};

const Sprockets = ({ edge }: { edge: "top" | "bottom" }) => (
  <div
    className="absolute inset-x-0 flex justify-around px-[6px]"
    style={edge === "top" ? { top: 8 } : { bottom: 8 }}
  >
    {Array.from({ length: 8 }, (_, hole) => (
      <span key={hole} className="block h-[8px] w-[12px] rounded-[2px] bg-[#0b0806]" />
    ))}
  </div>
);

const FilmCell = ({ index, label }: { index: number | null; label: string }) => (
  <div className="relative h-full shrink-0" style={{ width: PITCH }}>
    <Sprockets edge="top" />
    <div
      className="absolute overflow-hidden rounded-[3px]"
      style={{ height: FRAME_H, left: (PITCH - FRAME_W) / 2, top: 25, width: FRAME_W }}
    >
      {index === null ? <div className="size-full bg-[#140e0a]" /> : <FilmPhoto index={index} />}
    </div>
    <span
      className="absolute left-[14px] font-mono text-[9px] tracking-[0.12em] whitespace-pre text-[#ff9b3d]/85"
      style={{ top: 148 }}
    >
      {label}
    </span>
    <Sprockets edge="bottom" />
  </div>
);

export const FilmAdvanceLever = ({
  variant = "ratchet",
  frames = 6,
  strokeAngle = 140,
  detents = 12,
  finish = "chrome",
  demo = true,
  onFrameChange,
}: FilmAdvanceLeverProps) => {
  const theme = FINISHES[finish];
  const reduceMotion = useReducedMotion();
  const counterId = useId();
  const step = strokeAngle / detents;

  const [frame, setFrame] = useState(0);
  const [lockFlash, setLockFlash] = useState(0);
  const [pressed, setPressed] = useState(false);

  const leverTarget = useMotionValue(0);
  const angle = useSpring(leverTarget, LEVER_SPRING);
  const jolt = useMotionValue(0);
  const filmPos = useMotionValue(0);
  const live = useMotionValue(0);
  const wound = useMotionValue(0);
  const crank = useMotionValue(0);
  const thumb = useMotionValue(0);

  const leverRotate = useTransform(() => -angle.get() + jolt.get());

  const stripX = useTransform(
    filmPos,
    (position) => STAGE_W / 2 - PITCH / 2 - (position + LEADER_CELLS) * PITCH,
  );

  const counterY = useTransform(filmPos, (position) => COUNTER.r - ROW / 2 - position * ROW);
  const liveLength = useTransform(live, (value) => clamp(value / strokeAngle, 0, 1));
  const woundLength = useTransform(wound, (value) => clamp(value / strokeAngle, 0, 1));
  const thumbScale = useTransform(thumb, [0, 1], [1.25, 1]);

  const hubRef = useRef<HTMLDivElement>(null);

  const machine = useRef({
    completed: false,
    coupled: false,
    frame: 0,
    lastWind: 0,
    lockHit: false,
    rewinding: false,
    snapping: false,
    wound: 0,
  });

  const drag = useRef({ accum: 0, active: false, base: 0, previous: 0 });
  const tour = useRef<TourToken>({ cancelled: true, controls: null });

  const commit = useCallback(() => {
    const state = machine.current;
    state.frame += 1;
    state.completed = true;
    state.coupled = false;
    state.wound = 0;
    setFrame(state.frame);
    onFrameChange?.(state.frame);

    if (reduceMotion === true) {
      filmPos.set(state.frame);

      return;
    }

    animate(filmPos, state.frame, variant === "wind-on" ? FILM_FOLLOW : COUNTER_ROLL);
  }, [filmPos, onFrameChange, reduceMotion, variant]);

  const shudder = useCallback(() => {
    setLockFlash((count) => count + 1);

    if (reduceMotion === true) {
      return;
    }

    animate(jolt, [0, 3, -2.4, 1.6, -0.8, 0], { duration: 0.36, ease: "easeOut" });
  }, [jolt, reduceMotion]);

  const pull = useCallback(
    (raw: number) => {
      const state = machine.current;

      if (state.completed || state.rewinding) {
        return;
      }

      const lastFrame = state.frame >= frames - 1;
      const limit = lastFrame ? strokeAngle * 0.5 : strokeAngle;
      const wind = state.wound + Math.max(0, raw);

      if (!lastFrame && wind >= strokeAngle) {
        live.set(strokeAngle);
        leverTarget.set(strokeAngle - state.wound);
        state.lastWind = strokeAngle;
        commit();

        return;
      }

      let leverWind = detentLag(Math.min(wind, limit), step);

      if (wind > limit) {
        leverWind = limit + Math.min(2.5, (wind - limit) * 0.05);

        if (!state.lockHit) {
          state.lockHit = true;
          shudder();
        }
      }

      state.lastWind = Math.min(wind, limit);
      state.coupled = true;
      live.set(Math.min(leverWind, limit));
      leverTarget.set(leverWind - state.wound);
    },
    [commit, frames, leverTarget, live, shudder, step, strokeAngle],
  );

  const settle = useCallback(() => {
    const state = machine.current;

    if (state.completed) {
      state.completed = false;
    } else if (variant === "multi-stroke") {
      state.wound = Math.floor(state.lastWind / step + 1e-6) * step;
    }

    if (variant !== "multi-stroke") {
      state.wound = 0;
    }

    state.lockHit = false;
    state.lastWind = state.wound;
    leverTarget.set(0);
    animate(live, state.wound, LEVER_RETURN);
    animate(wound, state.wound, LEVER_RETURN);
  }, [leverTarget, live, step, variant, wound]);

  const release = useCallback(() => {
    const state = machine.current;

    const snaps =
      variant === "snap-through" &&
      !state.completed &&
      !state.snapping &&
      state.frame < frames - 1 &&
      state.lastWind >= strokeAngle * SNAP_POINT;

    if (!snaps) {
      settle();

      return;
    }

    state.snapping = true;
    const remaining = 1 - state.lastWind / strokeAngle;

    void (async () => {
      await animate(state.lastWind, strokeAngle + 1, {
        duration: reduceMotion === true ? 0 : 0.12 + remaining * 0.3,
        ease: SNAP_EASE,
        onUpdate: pull,
      });
      state.snapping = false;
      settle();
    })();
  }, [frames, pull, reduceMotion, settle, strokeAngle, variant]);

  useMotionValueEvent(angle, "change", (value) => {
    const state = machine.current;

    if (variant === "wind-on" && state.coupled && !state.rewinding) {
      const limit = state.frame >= frames - 1 ? strokeAngle * 0.5 : strokeAngle;

      if (filmPos.isAnimating()) {
        filmPos.stop();
      }

      filmPos.set(state.frame + clamp(value, 0, limit) / strokeAngle);
    }
  });

  const rewind = useCallback(async () => {
    const state = machine.current;

    if (state.frame === 0 || state.rewinding || drag.current.active) {
      return;
    }

    state.rewinding = true;
    state.coupled = false;
    state.frame = 0;
    state.wound = 0;
    state.lastWind = 0;
    setFrame(0);
    onFrameChange?.(0);
    animate(wound, 0, { duration: 0.4 });
    animate(live, 0, { duration: 0.4 });
    const duration = reduceMotion === true ? 0 : 1.3;
    animate(crank, crank.get() + 1080, { duration, ease: REWIND_EASE });
    await animate(filmPos, 0, { duration, ease: REWIND_EASE });
    state.rewinding = false;
  }, [crank, filmPos, live, onFrameChange, reduceMotion, wound]);

  const stroke = useCallback(
    async (token: TourToken, to: number, duration: number, hold: number) => {
      if (token.cancelled) {
        return;
      }

      animate(thumb, 1, { duration: 0.18 });
      await wait(160);

      if (token.cancelled) {
        return;
      }

      const controls = animate(0, to, { duration, ease: [0.42, 0, 0.22, 1], onUpdate: pull });
      token.controls = controls;
      await controls;
      await wait(hold);

      if (token.cancelled) {
        return;
      }

      release();
      animate(thumb, 0, { duration: 0.22 });
    },
    [pull, release, thumb],
  );

  const stopTour = useCallback(() => {
    tour.current.cancelled = true;
    tour.current.controls?.stop();
    thumb.set(0);
  }, [thumb]);

  useEffect(() => {
    if (!demo) {
      return noop;
    }

    const token: TourToken = { cancelled: false, controls: null };
    tour.current = token;

    const pause = (ms: number) => async () => {
      await wait(ms);
    };

    const advance = async () => {
      if (variant === "snap-through") {
        await stroke(token, strokeAngle * 0.72, 0.55, 90);
        await wait(220);

        return;
      }

      await stroke(token, strokeAngle + 8, 0.7, 120);
    };

    const steps: (() => Promise<void>)[] = [
      pause(900),
      async () => {
        await stroke(token, strokeAngle * 0.55, 1, 380);
      },
      pause(650),
      ...Array.from({ length: Math.max(0, frames - 1) }, () => [advance, pause(380)]).flat(),
      async () => {
        await stroke(token, strokeAngle, 0.6, 520);
      },
      pause(600),
      rewind,
      pause(700),
    ];

    const run: (index: number) => Promise<void> = async (index) => {
      if (token.cancelled) {
        return;
      }

      if (index >= steps.length) {
        void run(0);

        return;
      }

      const current = steps[index];

      if (current) {
        await current();
      }

      await run(index + 1);
    };

    void run(0);

    return () => {
      token.cancelled = true;
      token.controls?.stop();
    };
  }, [demo, frames, rewind, stroke, strokeAngle, variant]);

  const pointerAngle = (event: PointerEvent<HTMLElement>) => {
    const rect = hubRef.current?.getBoundingClientRect();

    if (!rect) {
      return 0;
    }

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    return (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (machine.current.rewinding || machine.current.snapping) {
      return;
    }

    stopTour();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { accum: 0, active: true, base: angle.get(), previous: pointerAngle(event) };
    setPressed(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;

    if (!state.active) {
      return;
    }

    const current = pointerAngle(event);
    state.accum += wrapDegrees(state.previous - current);
    state.previous = current;
    const raw = clamp(state.base + state.accum, -20, strokeAngle + 60);
    state.accum = raw - state.base;
    pull(raw);
  };

  const onPointerEnd = () => {
    if (!drag.current.active) {
      return;
    }

    drag.current.active = false;
    setPressed(false);
    release();
  };

  const strokeOnce = () => {
    stopTour();
    void stroke({ cancelled: false, controls: null }, strokeAngle + 8, 0.5, 80);
  };

  const onLeverClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail === 0) {
      strokeOnce();
    }
  };

  const onLeverKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowDown") {
      return;
    }

    event.preventDefault();
    strokeOnce();
  };

  const onRewind = () => {
    stopTour();
    void rewind();
  };

  const atEnd = frame >= frames - 1;
  const snapTheta = strokeAngle * SNAP_POINT;
  const detentThetas = Array.from({ length: detents }, (_, index) => (index + 1) * step);

  const cells = [
    ...Array.from({ length: LEADER_CELLS }, (_, index) => ({
      index: null,
      key: `lead-${index}`,
      label: index === LEADER_CELLS - 1 ? "▸ S    CAPSULE 400" : "",
    })),
    ...Array.from({ length: frames }, (_, index) => ({
      index,
      key: `frame-${index}`,
      label: `▸ ${index + 1}    ${index % 2 === 0 ? "CAPSULE 400" : photoName(index).toUpperCase()}`,
    })),
    ...Array.from({ length: 3 }, (_, index) => ({
      index: null,
      key: `tail-${index}`,
      label: index === 0 ? "▸ E" : "",
    })),
  ];

  return (
    <div className="relative select-none" style={{ width: STAGE_W }}>
      <div
        className="relative overflow-hidden"
        style={{
          height: STRIP_H,
          maskImage: "linear-gradient(90deg,transparent 0%,#000 20%,#000 80%,transparent 100%)",
          width: STAGE_W,
        }}
      >
        <motion.div
          className="absolute inset-y-0 left-0 flex bg-[#2a1d14] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),inset_0_-1px_0_rgba(0,0,0,0.6)]"
          style={{ x: stripX }}
        >
          {cells.map((cell) => (
            <FilmCell key={cell.key} index={cell.index} label={cell.label} />
          ))}
        </motion.div>
        <div
          className="pointer-events-none absolute rounded-[5px] shadow-[0_0_0_1px_rgba(255,255,255,0.65),0_0_0_200px_rgba(10,8,6,0.38)]"
          style={{
            height: FRAME_H + 6,
            left: STAGE_W / 2 - FRAME_W / 2 - 3,
            top: 22,
            width: FRAME_W + 6,
          }}
        />
      </div>

      <div className="relative mt-8" style={{ height: CAMERA_H, width: STAGE_W }}>
        <svg
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={STAGE_W}
          height={CAMERA_H}
          aria-hidden="true"
        >
          <path
            d={arcPath(0, strokeAngle, GAUGE_R)}
            fill="none"
            stroke="rgba(245,239,224,0.14)"
            strokeWidth={1}
          />
          {atEnd ? (
            <path
              d={arcPath(strokeAngle * 0.5, strokeAngle, GAUGE_R)}
              fill="none"
              stroke="#ff5a4a"
              strokeOpacity={0.6}
              strokeWidth={2}
              strokeDasharray="3 5"
            />
          ) : null}
          {variant === "snap-through" && !atEnd ? (
            <SnapMark live={live} strokeAngle={strokeAngle} theta={snapTheta} />
          ) : null}
          {variant === "multi-stroke" ? (
            <motion.path
              d={arcPath(0, strokeAngle, GAUGE_R)}
              fill="none"
              stroke="#ffb547"
              strokeWidth={6}
              style={{ pathLength: woundLength }}
            />
          ) : null}
          <motion.path
            d={arcPath(0, strokeAngle, GAUGE_R)}
            fill="none"
            stroke="#f5efe0"
            strokeWidth={2}
            style={{ pathLength: liveLength }}
          />
          {detentThetas.map((theta) => (
            <GaugeDot key={theta} live={live} theta={theta} />
          ))}
        </svg>

        <div
          className="absolute rounded-t-[10px] shadow-[0_-6px_18px_rgba(0,0,0,0.35)]"
          style={{
            background: "linear-gradient(180deg,#3a3a3d 0%,#3a3a3d 16%,#141416 17%,#141416 100%)",
            height: 54,
            left: 230,
            top: 0,
            width: 140,
          }}
        >
          <div
            className="absolute inset-x-0 top-[14px] h-[22px]"
            style={{ background: "repeating-linear-gradient(90deg,#2b2b2e 0 3px,#0c0c0e 3px 6px)" }}
          />
        </div>

        <div
          className="absolute rounded-[26px] shadow-[0_24px_40px_-12px_rgba(0,0,0,0.7),0_2px_0_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.5),inset_0_-2px_0_rgba(0,0,0,0.25)] ring-2 ring-[#111]"
          style={{
            background: theme.plate,
            height: PLATE.h,
            left: PLATE.x,
            top: PLATE.y,
            width: PLATE.w,
          }}
        />

        <div
          className="absolute flex items-start justify-center pt-[16px] shadow-[0_3px_6px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.6)]"
          style={{
            background: theme.raised,
            clipPath: "polygon(14% 0,86% 0,100% 100%,0 100%)",
            height: 66,
            left: 236,
            top: 54,
            width: 128,
          }}
        >
          <span
            className="font-mono text-[9px] font-semibold tracking-[0.32em]"
            style={{ color: theme.engrave }}
          >
            CAPSULE
          </span>
        </div>
        <div
          className="absolute h-[14px] w-[46px] rounded-[2px] bg-[#1c1c1e] shadow-[inset_0_0_0_2px_rgba(255,255,255,0.18)]"
          style={{ left: 277, top: 96 }}
        />

        <button
          type="button"
          aria-label="Rewind to first frame"
          disabled={frame === 0}
          onClick={onRewind}
          className="absolute rounded-full transition-[opacity,filter] duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffb547] enabled:cursor-pointer disabled:opacity-80 disabled:saturate-50"
          style={{ height: 60, left: REWIND.x - 30, top: REWIND.y - 30, width: 60 }}
        >
          <span
            className="absolute inset-0 rounded-full shadow-[0_3px_8px_rgba(0,0,0,0.45)]"
            style={{ background: theme.knurl }}
          />
          <span
            className="absolute inset-[6px] rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
            style={{ background: theme.dial }}
          />
          <motion.span className="absolute inset-0" style={{ rotate: crank }}>
            <span
              className="absolute top-1/2 left-1/2 h-[8px] w-[26px] -translate-y-1/2 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
              style={{ background: theme.arm }}
            />
            <span className="absolute top-1/2 left-[calc(50%+20px)] size-[10px] -translate-y-1/2 rounded-full bg-[#111] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]" />
            <span
              className="absolute top-1/2 left-1/2 size-[12px] -translate-1/2 rounded-full"
              style={{ background: theme.raised }}
            />
          </motion.span>
        </button>

        <div
          className="absolute overflow-hidden rounded-full bg-[#0c0c0d]"
          style={{
            height: COUNTER.r * 2,
            left: COUNTER.x - COUNTER.r,
            top: COUNTER.y - COUNTER.r,
            width: COUNTER.r * 2,
          }}
        >
          <motion.div className="absolute inset-x-0 top-0" style={{ y: counterY }}>
            {Array.from({ length: frames }, (_, index) => (
              <div
                key={index}
                className="flex items-center justify-center font-mono text-[17px] font-bold text-[#f5efe0] tabular-nums"
                style={{ height: ROW }}
              >
                {index + 1}
              </div>
            ))}
          </motion.div>
          <div className="pointer-events-none absolute inset-0 rounded-full bg-[linear-gradient(180deg,rgba(0,0,0,0.85)_0%,transparent_30%,transparent_70%,rgba(0,0,0,0.85)_100%)]" />
          <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_25%,rgba(255,255,255,0.35)_0%,transparent_38%)]" />
        </div>
        <motion.div
          key={lockFlash}
          className="pointer-events-none absolute rounded-full"
          initial={lockFlash === 0 ? false : { boxShadow: "0 0 0 4px rgba(255,90,74,1)" }}
          animate={{ boxShadow: "0 0 0 4px rgba(255,90,74,0)" }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          style={{
            height: COUNTER.r * 2 + 6,
            left: COUNTER.x - COUNTER.r - 3,
            top: COUNTER.y - COUNTER.r - 3,
            width: COUNTER.r * 2 + 6,
          }}
        />
        <div
          className="pointer-events-none absolute rounded-full shadow-[inset_0_0_0_3px_rgba(0,0,0,0.25),0_1px_0_rgba(255,255,255,0.5)]"
          style={{
            height: COUNTER.r * 2 + 6,
            left: COUNTER.x - COUNTER.r - 3,
            top: COUNTER.y - COUNTER.r - 3,
            width: COUNTER.r * 2 + 6,
          }}
        />
        <span
          className="pointer-events-none absolute h-0 w-0 border-y-[4px] border-r-[6px] border-y-transparent border-r-[#ff5a4a]"
          style={{ left: COUNTER.x + COUNTER.r + 6, top: COUNTER.y - 4 }}
        />

        <motion.button
          type="button"
          aria-label="Advance to next frame"
          aria-describedby={counterId}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={onPointerEnd}
          onClick={onLeverClick}
          onKeyDown={onLeverKey}
          className="absolute cursor-grab touch-none rounded-full outline-none before:absolute before:-inset-x-2 before:-inset-y-4 before:content-[''] focus-visible:ring-2 focus-visible:ring-[#ffb547] active:cursor-grabbing"
          style={{
            filter: "drop-shadow(0 6px 6px rgba(0,0,0,0.45))",
            height: 22,
            left: HUB.x - LEVER_L,
            originX: `${LEVER_L}px`,
            originY: "11px",
            rotate: leverRotate,
            top: HUB.y - 11,
            width: LEVER_L + 24,
          }}
        >
          <span
            className="absolute top-1/2 -translate-y-1/2"
            style={{
              background: theme.arm,
              clipPath: "polygon(0 22%,100% 0,100% 100%,0 78%)",
              height: 20,
              left: 24,
              width: LEVER_L - 24,
            }}
          />
          <span
            className="absolute rounded-full"
            style={{ background: theme.arm, height: 48, left: LEVER_L - 24, top: -13, width: 48 }}
          />
          <span
            className={`absolute top-1/2 left-0 h-[22px] w-[40px] -translate-y-1/2 rounded-[11px] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-2px_0_rgba(0,0,0,0.5)] transition-colors duration-150 ${pressed ? "bg-[#2c2c30]" : "bg-[#141416]"}`}
          />
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-[20px] size-[46px] -translate-1/2 rounded-full border border-white/70 bg-white/25 shadow-[0_4px_14px_rgba(0,0,0,0.35)]"
            style={{ opacity: thumb, scale: thumbScale }}
          />
        </motion.button>

        <div
          ref={hubRef}
          className="pointer-events-none absolute rounded-full shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
          style={{
            background: theme.knurl,
            height: 66,
            left: HUB.x - 33,
            top: HUB.y - 33,
            width: 66,
          }}
        >
          <svg className="absolute inset-[5px]" viewBox="0 0 56 56" aria-hidden="true">
            <circle cx="28" cy="28" r="28" fill={theme.dial} />
            {DIAL_SPEEDS.map((label, index) => {
              const rad = ((index * 40 - 120) * Math.PI) / 180;

              return (
                <text
                  key={label}
                  x={28 + 20 * Math.cos(rad)}
                  y={28 + 20 * Math.sin(rad) + 2}
                  fill={label === "60" ? "#ff9b3d" : "rgba(255,255,255,0.75)"}
                  fontFamily="ui-monospace, monospace"
                  fontSize="5.5"
                  textAnchor="middle"
                >
                  {label}
                </text>
              );
            })}
          </svg>
          <span
            className="absolute top-1/2 left-1/2 size-[20px] -translate-1/2 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.7)]"
            style={{ background: FINISHES.chrome.raised }}
          />
        </div>
      </div>

      <p id={counterId} className="sr-only" aria-live="polite">
        {`Frame ${frame + 1} of ${frames}${atEnd ? ", end of roll" : ""}`}
      </p>
    </div>
  );
};
