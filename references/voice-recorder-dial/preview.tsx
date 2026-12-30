"use client";

import { useEffect, useReducer, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

import { VoiceRecorderDial } from "./voice-recorder-dial";
import type { RecorderStatus, VoiceRecorderDialProps } from "./voice-recorder-dial";

export const controls = {
  state: {
    default: "tour",
    group: "Take",
    label: "State",
    options: [
      { label: "Auto tour", value: "tour" },
      { label: "Idle", value: "idle" },
      { label: "Recording", value: "recording" },
      { label: "Paused", value: "paused" },
      { label: "Stopped", value: "stopped" },
    ],
    type: "select",
  },
  lapSeconds: {
    default: 12,
    group: "Take",
    label: "Seconds per lap",
    max: 30,
    min: 6,
    step: 1,
    type: "number",
  },
  ticks: {
    default: 120,
    group: "Ring",
    label: "Ticks",
    max: 180,
    min: 48,
    step: 4,
    type: "number",
  },
  reach: { default: 36, group: "Ring", label: "Reach", max: 44, min: 10, step: 1, type: "number" },
  jitter: {
    default: 0.5,
    group: "Ring",
    label: "Tremble",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  accent: { default: "#ff4444", group: "Color", label: "Accent", type: "color" },
  surface: { default: "#151619", group: "Color", label: "Surface", type: "color" },
  ink: { default: "#ffffff", group: "Color", label: "Ink", type: "color" },
  muted: { default: "#8e9299", group: "Color", label: "Muted", type: "color" },
  background: { default: "#e6e6e6", group: "Color", label: "Backdrop", type: "color" },
  unitLabel: {
    default: "W - 01",
    group: "Copy",
    label: "Unit",
    placeholder: "Unit name",
    type: "text",
  },
  inputLabel: {
    default: "AUDIO_IN",
    group: "Copy",
    label: "Input",
    placeholder: "Input name",
    type: "text",
  },
  rateLabel: {
    default: "44.1 kHz",
    group: "Copy",
    label: "Rate",
    placeholder: "Sample rate",
    type: "text",
  },
} as const;

interface PreviewProps {
  accent: string;
  background: string;
  ink: string;
  inputLabel: string;
  jitter: number;
  lapSeconds: number;
  muted: string;
  rateLabel: string;
  reach: number;
  state: "idle" | "paused" | "recording" | "stopped" | "tour";
  surface: string;
  ticks: number;
  unitLabel: string;
}

const FONTS =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap";

const PRE_ROLL = 8.5;
const RESUME_TOUR_AFTER = 9;

interface TourStep {
  review?: boolean;
  seconds: number;
  status: RecorderStatus;
}

const OPENING: TourStep = { seconds: 5, status: "recording" };

const TOUR: readonly TourStep[] = [
  OPENING,
  { seconds: 1.6, status: "paused" },
  { seconds: 3, status: "recording" },
  { seconds: 1.3, status: "stopped" },
  { review: true, seconds: 3.6, status: "stopped" },
  { seconds: 1, status: "stopped" },
  { seconds: 8, status: "recording" },
];

const stepAt = (index: number) => TOUR[index] ?? OPENING;

interface TourState {
  held: number;
  index: number;
  position: number | undefined;
}

type TourAction =
  | { type: "advance" }
  | { position: number; type: "review" }
  | { status: RecorderStatus; type: "press" }
  | { position: number; type: "seek" };

const tourReducer = (state: TourState, action: TourAction) => {
  if (action.type === "review") {
    return { ...state, position: action.position };
  }

  if (action.type === "advance") {
    const index = state.index + 1 < TOUR.length ? state.index + 1 : 1;

    return { held: 0, index, position: undefined };
  }

  const status = action.type === "press" ? action.status : "stopped";

  return {
    held: state.held + 1,
    index: TOUR.findIndex((step) => step.status === status),
    position: action.type === "seek" ? action.position : undefined,
  };
};

const useTour = () => {
  const [{ held, index, position }, dispatch] = useReducer(tourReducer, {
    held: 0,
    index: 0,
    position: undefined,
  });

  const recordedRef = useRef(PRE_ROLL);

  useEffect(() => {
    const step = stepAt(index);
    const startedAt = performance.now();

    const timer = window.setTimeout(
      () => {
        dispatch({ type: "advance" });
      },
      (held > 0 ? RESUME_TOUR_AFTER : step.seconds) * 1000,
    );

    const review =
      step.review === true && held === 0
        ? animate(0, recordedRef.current, {
            duration: step.seconds,
            ease: [0.45, 0, 0.55, 1],
            onUpdate: (next) => {
              dispatch({ position: next, type: "review" });
            },
          })
        : null;

    return () => {
      window.clearTimeout(timer);
      review?.stop();

      if (step.status === "recording") {
        recordedRef.current += (performance.now() - startedAt) / 1000;
      }

      if (step.status === "stopped" && index === TOUR.length - 2) {
        recordedRef.current = 0;
      }
    };
  }, [held, index]);

  return {
    onPositionChange: (next: number) => {
      dispatch({ position: next, type: "seek" });
    },
    onStatusChange: (status: RecorderStatus) => {
      if (stepAt(index).status === "stopped") {
        recordedRef.current = 0;
      }

      dispatch({ status, type: "press" });
    },
    position,
    status: stepAt(index).status,
  };
};

const TourRecorder = (props: VoiceRecorderDialProps) => (
  <VoiceRecorderDial {...props} {...useTour()} defaultElapsed={PRE_ROLL} />
);

const Preview = ({
  accent = controls.accent.default,
  background = controls.background.default,
  ink = controls.ink.default,
  inputLabel = controls.inputLabel.default,
  jitter = controls.jitter.default,
  lapSeconds = controls.lapSeconds.default,
  muted = controls.muted.default,
  rateLabel = controls.rateLabel.default,
  reach = controls.reach.default,
  state = controls.state.default,
  surface = controls.surface.default,
  ticks = controls.ticks.default,
  unitLabel = controls.unitLabel.default,
}: Partial<PreviewProps>) => {
  const reduceMotion = useReducedMotion();

  const look = {
    accent,
    ink,
    inputLabel,
    jitter,
    lapSeconds,
    muted,
    rateLabel,
    reach,
    surface,
    ticks,
    unitLabel,
  };

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-hidden p-4"
      style={{ background }}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      {state === "tour" && reduceMotion !== true ? (
        <TourRecorder {...look} />
      ) : (
        <VoiceRecorderDial
          key={state}
          {...look}
          defaultElapsed={PRE_ROLL}
          defaultStatus={state === "tour" ? "recording" : state}
        />
      )}
    </main>
  );
};

export default Preview;
