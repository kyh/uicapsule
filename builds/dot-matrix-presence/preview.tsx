"use client";

import { useEffect, useState } from "react";

import { DotMatrixPresence, presenceStates } from "./dot-matrix-presence";
import type { PresenceState } from "./dot-matrix-presence";

export const controls = {
  state: {
    default: "tour",
    group: "Presence",
    label: "State",
    options: [
      { label: "Tour all", value: "tour" },
      { label: "Idle", value: "idle" },
      { label: "Listening", value: "listening" },
      { label: "Thinking", value: "thinking" },
      { label: "Speaking", value: "speaking" },
    ],
    type: "select",
  },
  dwell: {
    default: 3.6,
    group: "Presence",
    label: "Tour hold (s)",
    max: 10,
    min: 1.5,
    step: 0.1,
    type: "number",
  },
  followPointer: {
    default: true,
    group: "Presence",
    label: "Follow the pointer",
    type: "boolean",
  },
  gazeReach: {
    default: 1,
    group: "Presence",
    label: "Gaze reach",
    max: 1.5,
    min: 0,
    step: 0.05,
    type: "number",
  },
  speed: {
    default: 1,
    group: "Motion",
    label: "Speed",
    max: 2.5,
    min: 0.25,
    step: 0.05,
    type: "number",
  },
  morphDuration: {
    default: 0.7,
    group: "Motion",
    label: "Morph (s)",
    max: 2.5,
    min: 0.15,
    step: 0.05,
    type: "number",
  },
  voiceGain: {
    default: 1,
    group: "Motion",
    label: "Voice level",
    max: 1.6,
    min: 0,
    step: 0.05,
    type: "number",
  },
  columns: { default: 31, group: "Matrix", label: "Columns", max: 49, min: 17, type: "stepper" },
  ringSize: {
    default: 0.82,
    group: "Matrix",
    label: "Ring size",
    max: 1,
    min: 0.4,
    step: 0.02,
    type: "number",
  },
  ringWeight: {
    default: 0.18,
    group: "Matrix",
    label: "Ring weight",
    max: 0.4,
    min: 0.05,
    step: 0.01,
    type: "number",
  },
  glow: {
    default: 0.35,
    group: "Matrix",
    label: "Glow",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  color: { default: "#ffffff", group: "Look", label: "Ring color", type: "color" },
  accent: { default: "#ff3300", group: "Look", label: "Status light", type: "color" },
  readouts: { default: true, group: "Look", label: "Readouts", type: "boolean" },
} as const;

interface PreviewProps {
  accent: string;
  color: string;
  columns: number;
  dwell: number;
  followPointer: boolean;
  gazeReach: number;
  glow: number;
  morphDuration: number;
  readouts: boolean;
  ringSize: number;
  ringWeight: number;
  speed: number;
  state: PresenceState | "tour";
  voiceGain: number;
}

const Preview = ({
  accent = controls.accent.default,
  color = controls.color.default,
  columns = controls.columns.default,
  dwell = controls.dwell.default,
  followPointer = controls.followPointer.default,
  gazeReach = controls.gazeReach.default,
  glow = controls.glow.default,
  morphDuration = controls.morphDuration.default,
  readouts = controls.readouts.default,
  ringSize = controls.ringSize.default,
  ringWeight = controls.ringWeight.default,
  speed = controls.speed.default,
  state = controls.state.default,
  voiceGain = controls.voiceGain.default,
}: Partial<PreviewProps>) => {
  const [stop, setStop] = useState(0);
  const touring = state === "tour";

  useEffect(() => {
    if (!touring) {
      return () => null;
    }

    const timer = setTimeout(() => {
      setStop(stop + 1);
    }, dwell * 1000);

    return () => {
      clearTimeout(timer);
    };
  }, [dwell, stop, touring]);

  return (
    <main className="flex h-dvh items-center justify-center overflow-hidden bg-black p-4">
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=JetBrains+Mono&display=swap"
        precedence="default"
      />
      <DotMatrixPresence
        className="max-w-[min(100%,calc((100dvh-10rem)*1.25))] sm:w-170"
        accent={accent}
        color={color}
        columns={columns}
        followPointer={followPointer}
        gazeReach={gazeReach}
        glow={glow}
        morphDuration={morphDuration}
        onPoke={() => {
          if (touring) {
            setStop(stop + 1);
          }
        }}
        readouts={readouts}
        ringSize={ringSize}
        ringWeight={ringWeight}
        speed={speed}
        state={touring ? (presenceStates[stop % presenceStates.length] ?? "idle") : state}
        voiceGain={voiceGain}
      />
    </main>
  );
};

export default Preview;
