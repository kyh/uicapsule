"use client";

import { animate } from "motion/react";

import { EclipseLogin } from "./eclipse-login";

export const controls = {
  fringe: { default: "#4a88ff", group: "Light", label: "Plasma", type: "color" },
  core: { default: "#ffffff", group: "Light", label: "Core", type: "color" },
  glow: {
    default: 1,
    group: "Light",
    label: "Exposure",
    max: 1.8,
    min: 0.4,
    step: 0.05,
    type: "number",
  },
  width: {
    default: 1,
    group: "Light",
    label: "Arc width",
    max: 1.8,
    min: 0.4,
    step: 0.05,
    type: "number",
  },
  wave: { default: 1, group: "Light", label: "Wave", max: 2, min: 0, step: 0.1, type: "number" },
  bend: {
    default: 0.5,
    group: "Light",
    label: "Pointer bend",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  speed: {
    default: 1,
    group: "Light",
    label: "Speed",
    max: 3,
    min: 0.2,
    step: 0.1,
    type: "number",
  },
  drift: { default: true, group: "Light", label: "Drifts by itself", type: "boolean" },
  outcome: {
    default: "accept",
    group: "Sign in",
    label: "Sign in",
    options: [
      { label: "Accepted", value: "accept" },
      { label: "Refused", value: "refuse" },
    ],
    type: "select",
  },
  latency: {
    default: 1800,
    group: "Sign in",
    label: "Answer after (ms)",
    max: 5000,
    min: 0,
    step: 100,
    type: "number",
  },
  theme: {
    default: "dark",
    group: "Page",
    label: "Theme",
    options: [
      { label: "Dark", value: "dark" },
      { label: "Light", value: "light" },
    ],
    type: "select",
  },
  title: { default: "Authenticate", group: "Page", label: "Title", type: "text" },
  submit: { default: "INITIALIZE UPLINK", group: "Page", label: "Button", type: "text" },
} as const;

interface PreviewProps {
  bend: number;
  core: string;
  drift: boolean;
  fringe: string;
  glow: number;
  latency: number;
  outcome: "accept" | "refuse";
  speed: number;
  submit: string;
  theme: "dark" | "light";
  title: string;
  wave: number;
  width: number;
}

const simulateSignIn = async (outcome: PreviewProps["outcome"], latency: number) => {
  await animate(0, 1, { duration: latency / 1000 });

  if (outcome === "refuse") {
    throw new Error("That passcode was refused. Try it again.");
  }
};

const Preview = ({
  bend = controls.bend.default,
  core = controls.core.default,
  drift = controls.drift.default,
  fringe = controls.fringe.default,
  glow = controls.glow.default,
  latency = controls.latency.default,
  outcome = controls.outcome.default,
  speed = controls.speed.default,
  submit = controls.submit.default,
  theme = controls.theme.default,
  title = controls.title.default,
  wave = controls.wave.default,
  width = controls.width.default,
}: Partial<PreviewProps>) => (
  <EclipseLogin
    key={theme}
    copy={{ submit, title }}
    defaultTheme={theme}
    light={{ bend, core, drift, fringe, glow, speed, wave, width }}
    onSubmit={async () => {
      await simulateSignIn(outcome, latency);
    }}
  />
);

export default Preview;
