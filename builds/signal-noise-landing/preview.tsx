"use client";

import { LANDING_COPY, SignalNoiseLanding } from "./signal-noise-landing";

export const controls = {
  tuning: {
    default: 0.4,
    group: "Tuning",
    label: "Signal to noise",
    max: 1,
    min: 0,
    step: 0.01,
    type: "number",
  },
  autoTune: { default: true, group: "Tuning", label: "Sweeps by itself", type: "boolean" },
  tuneSpeed: {
    default: 1,
    group: "Tuning",
    label: "Sweep speed",
    max: 3,
    min: 0.4,
    step: 0.1,
    type: "number",
  },
  lens: {
    default: 150,
    group: "Tuning",
    label: "Pointer lens (px)",
    max: 400,
    min: 0,
    step: 10,
    type: "number",
  },
  cell: {
    default: 6,
    group: "Wave",
    label: "Square (px)",
    max: 14,
    min: 3,
    step: 1,
    type: "number",
  },
  amplitude: {
    default: 1,
    group: "Wave",
    label: "Swing",
    max: 1.7,
    min: 0.2,
    step: 0.05,
    type: "number",
  },
  wavelength: {
    default: 754,
    group: "Wave",
    label: "Wavelength (px)",
    max: 1800,
    min: 240,
    step: 2,
    type: "number",
  },
  spread: {
    default: 15,
    group: "Wave",
    label: "Softness (squares)",
    max: 40,
    min: 5,
    step: 1,
    type: "number",
  },
  grain: {
    default: 0.1,
    group: "Wave",
    label: "Grain",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  speed: { default: 1, group: "Wave", label: "Speed", max: 3, min: 0, step: 0.1, type: "number" },
  background: { default: "#111111", group: "Look", label: "Page", type: "color" },
  foreground: { default: "#ffffff", group: "Look", label: "Text", type: "color" },
  ink: { default: "#eeeeee", group: "Look", label: "Squares", type: "color" },
  brand: { default: LANDING_COPY.brand, group: "Copy", label: "Brand", type: "text" },
  sub: { default: LANDING_COPY.sub, group: "Copy", label: "Intro", type: "text" },
} as const;

interface PreviewProps {
  amplitude: number;
  autoTune: boolean;
  background: string;
  brand: string;
  cell: number;
  foreground: string;
  grain: number;
  ink: string;
  lens: number;
  speed: number;
  spread: number;
  sub: string;
  tuneSpeed: number;
  tuning: number;
  wavelength: number;
}

const Preview = ({
  amplitude = controls.amplitude.default,
  autoTune = controls.autoTune.default,
  background = controls.background.default,
  brand = controls.brand.default,
  cell = controls.cell.default,
  foreground = controls.foreground.default,
  grain = controls.grain.default,
  ink = controls.ink.default,
  lens = controls.lens.default,
  speed = controls.speed.default,
  spread = controls.spread.default,
  sub = controls.sub.default,
  tuneSpeed = controls.tuneSpeed.default,
  tuning = controls.tuning.default,
  wavelength = controls.wavelength.default,
}: Partial<PreviewProps>) => (
  <SignalNoiseLanding
    autoTune={autoTune}
    background={background}
    copy={{ ...LANDING_COPY, brand, sub }}
    foreground={foreground}
    tuneSpeed={tuneSpeed}
    tuning={tuning}
    wave={{ amplitude, cell, grain, ink, lens, speed, spread, wavelength }}
  />
);

export default Preview;
