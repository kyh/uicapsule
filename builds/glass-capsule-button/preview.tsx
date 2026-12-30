"use client";

import { GlassCapsuleButton, GlassCapsuleField } from "./glass-capsule-button";

export const controls = {
  label: { default: "Initialize", group: "Copy", placeholder: "Initialize", type: "text" },
  runningLabel: {
    default: "Starting",
    group: "Copy",
    label: "Running label",
    placeholder: "Starting",
    type: "text",
  },
  doneLabel: {
    default: "Online",
    group: "Copy",
    label: "Done label",
    placeholder: "Online",
    type: "text",
  },
  size: { default: 25, group: "Glass", label: "Size", max: 32, min: 12, step: 1, type: "number" },
  refraction: { default: 1, group: "Glass", max: 3, min: 0, step: 0.05, type: "number" },
  bounce: {
    default: 0.7,
    group: "Glass",
    label: "Press bounce",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  tint: { default: "#6699e6", group: "Light", label: "Caustic tint", type: "color" },
  caustics: { default: 1, group: "Light", max: 4, min: 0, step: 0.1, type: "number" },
  rippleStrength: {
    default: 1,
    group: "Light",
    label: "Click ripple",
    max: 2,
    min: 0,
    step: 0.05,
    type: "number",
  },
  speed: {
    default: 1,
    group: "Light",
    label: "Drift speed",
    max: 4,
    min: 0,
    step: 0.1,
    type: "number",
  },
  duration: {
    default: 2.4,
    group: "Demo",
    label: "Run time (s)",
    max: 8,
    min: 0.5,
    step: 0.1,
    type: "number",
  },
  hold: {
    default: 2.2,
    group: "Demo",
    label: "Done hold (s)",
    max: 6,
    min: 0.5,
    step: 0.1,
    type: "number",
  },
  autoPlay: { default: true, group: "Demo", label: "Press itself when idle", type: "boolean" },
} as const;

interface PreviewProps {
  label: string;
  runningLabel: string;
  doneLabel: string;
  size: number;
  refraction: number;
  bounce: number;
  tint: string;
  caustics: number;
  rippleStrength: number;
  speed: number;
  duration: number;
  hold: number;
  autoPlay: boolean;
}

const Preview = ({
  label = controls.label.default,
  runningLabel = controls.runningLabel.default,
  doneLabel = controls.doneLabel.default,
  size = controls.size.default,
  refraction = controls.refraction.default,
  bounce = controls.bounce.default,
  tint = controls.tint.default,
  caustics = controls.caustics.default,
  rippleStrength = controls.rippleStrength.default,
  speed = controls.speed.default,
  duration = controls.duration.default,
  hold = controls.hold.default,
  autoPlay = controls.autoPlay.default,
}: Partial<PreviewProps>) => (
  <main className="h-dvh bg-[#050507]">
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap"
      precedence="default"
    />
    <GlassCapsuleField
      className="size-full"
      bounce={bounce}
      caustics={caustics}
      refraction={refraction}
      rippleStrength={rippleStrength}
      speed={speed}
      tint={tint}
    >
      <GlassCapsuleButton
        autoPlay={autoPlay}
        duration={duration}
        hold={hold}
        labels={{ done: doneLabel, idle: label, running: runningLabel }}
        style={{ fontSize: `min(${size}px, 4.4vw)` }}
      />
    </GlassCapsuleField>
  </main>
);

export default Preview;
