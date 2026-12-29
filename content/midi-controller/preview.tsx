"use client";

import { MidiController } from "./midi-controller";

export const controls = {
  size: {
    default: 960,
    group: "Hardware",
    label: "Width",
    max: 1160,
    min: 580,
    step: 20,
    type: "number",
  },
  tilt: {
    default: 5,
    group: "Hardware",
    label: "Tilt",
    max: 32,
    min: 0,
    step: 1,
    type: "number",
  },
  chassisColor: { default: "#2a2e33", group: "Hardware", label: "Chassis", type: "color" },
  brand: {
    default: "SYNTH-ONE",
    group: "Hardware",
    label: "Name plate",
    placeholder: "Name plate",
    type: "text",
  },
  accentColor: { default: "#66c2d9", group: "Light", label: "Puck and knob", type: "color" },
  padColor: { default: "#b8c96c", group: "Light", label: "Pads and faders", type: "color" },
  recordColor: { default: "#d84848", group: "Light", label: "Record", type: "color" },
  glow: { default: 1, group: "Light", label: "Glow", max: 2.5, min: 0, step: 0.1, type: "number" },
  background: { default: "#0f0f10", group: "Light", label: "Background", type: "color" },
  autoPlay: { default: true, group: "Playback", label: "Play by itself", type: "boolean" },
  speed: {
    default: 1,
    group: "Playback",
    label: "Speed",
    max: 2,
    min: 0.25,
    step: 0.05,
    type: "number",
  },
  trail: {
    default: 0.7,
    group: "Playback",
    label: "Puck trail",
    max: 2.5,
    min: 0,
    step: 0.1,
    type: "number",
  },
} as const;

interface PreviewProps {
  accentColor: string;
  autoPlay: boolean;
  background: string;
  brand: string;
  chassisColor: string;
  glow: number;
  padColor: string;
  recordColor: string;
  size: number;
  speed: number;
  tilt: number;
  trail: number;
}

const Preview = ({
  accentColor = controls.accentColor.default,
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  brand = controls.brand.default,
  chassisColor = controls.chassisColor.default,
  glow = controls.glow.default,
  padColor = controls.padColor.default,
  recordColor = controls.recordColor.default,
  size = controls.size.default,
  speed = controls.speed.default,
  tilt = controls.tilt.default,
  trail = controls.trail.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden p-4 sm:p-8"
    style={{ backgroundColor: background }}
  >
    <MidiController
      accentColor={accentColor}
      autoPlay={autoPlay}
      chassisColor={chassisColor}
      glow={glow}
      labels={{ brand }}
      padColor={padColor}
      recordColor={recordColor}
      size={size}
      speed={speed}
      tilt={tilt}
      trail={trail}
    />
  </main>
);

export default Preview;
